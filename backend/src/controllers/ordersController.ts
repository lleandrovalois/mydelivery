import crypto from 'crypto';
import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { sseService } from '../services/sseService.js';
import { evolutionService } from '../services/evolutionService.js';
import { emitTrackingUpdate } from './trackingController.js';
import {
  buildExactPhoneVariants,
  cleanAddressText,
  computeDeposit,
  computePaidAmount,
  createOrderWithUniqueNumber,
  formatBRL,
  formatNowBr,
  isValidDeliveryAddress,
  recordClientAddress,
} from '../utils/orderHelpers.js';

const VALID_STATUS = new Set([
  'NOVO_ORCAMENTO',
  'CONFIRMADO',
  'EM_PRODUCAO',
  'PRONTO_ENTREGA',
  'CONCLUIDO',
  'AGUARDANDO_ESTORNO',
  'CANCELADO',
]);

const VALID_PAYMENT_STATUS = new Set([
  'PENDENTE',
  'SINAL_PAGO',
  'PAGO_INTEGRAL',
  'ESTORNO_PENDENTE',
  'ESTORNADO',
]);

const ORDER_INCLUDE = {
  cliente: {
    include: {
      enderecos: {
        orderBy: { lastUsedAt: 'desc' as const },
        take: 5,
      },
    },
  },
  entregador: true,
  itens: {
    include: { produto: true },
  },
};

export const ordersController = {
  async listar(req: Request, res: Response) {
    try {
      const { status, origem, search, limit, offset } = req.query;

      const whereClause: any = {};
      if (status && typeof status === 'string') {
        whereClause.status = status;
      }
      if (origem && typeof origem === 'string') {
        whereClause.origem = origem;
      }
      if (search && typeof search === 'string') {
        whereClause.OR = [
          { numero: { contains: search } },
          { cliente: { nome: { contains: search } } },
          { cliente: { telefone: { contains: search } } },
        ];
      }

      const take = limit ? Math.min(500, Math.max(1, Number(limit) || 200)) : 200;
      const skip = offset ? Math.max(0, Number(offset) || 0) : 0;

      const pedidos = await prisma.order.findMany({
        where: whereClause,
        orderBy: { dataHoraEntrega: 'asc' },
        take,
        skip,
        include: ORDER_INCLUDE,
      });

      return res.json(pedidos);
    } catch (error) {
      console.error('Erro ao listar pedidos:', error);
      return res.status(500).json({ error: 'Erro ao listar pedidos' });
    }
  },

  async obterPorId(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const pedido = await prisma.order.findUnique({
        where: { id },
        include: ORDER_INCLUDE,
      });

      if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado' });
      return res.json(pedido);
    } catch (error) {
      console.error('Erro ao obter pedido:', error);
      return res.status(500).json({ error: 'Erro ao obter pedido' });
    }
  },

  async criarManual(req: Request, res: Response) {
    try {
      const {
        cliente,
        tipoEntrega = 'ENTREGA',
        dataHoraEntrega,
        itens,
        taxaEntrega = 0,
        formaPagamento = 'PIX',
        statusPagamento = 'PENDENTE',
        observacoesGerais = '',
      } = req.body;

      if (!cliente || !cliente.nome || !cliente.telefone) {
        return res.status(400).json({ error: 'Nome e telefone do cliente são obrigatórios' });
      }
      if (!Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({ error: 'Adicione ao menos um item ao pedido' });
      }

      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
      const cleanPhone = String(cliente.telefone).replace(/\D/g, '');
      const phoneVariants = buildExactPhoneVariants(cleanPhone);

      let clientRecord = await prisma.client.findFirst({
        where: { telefone: { in: phoneVariants } },
      });

      const enderecoInformado = cleanAddressText(cliente.endereco);
      const isEntrega = String(tipoEntrega || 'ENTREGA').toUpperCase() !== 'RETIRADA';

      if (clientRecord) {
        clientRecord = await prisma.client.update({
          where: { id: clientRecord.id },
          data: {
            nome: String(cliente.nome).trim(),
          },
        });
      } else {
        clientRecord = await prisma.client.create({
          data: {
            nome: String(cliente.nome).trim(),
            telefone: cleanPhone,
            endereco: isEntrega && isValidDeliveryAddress(enderecoInformado) ? enderecoInformado : null,
          },
        });
      }

      let enderecoFinalPedido: string | null = null;
      if (isEntrega) {
        if (isValidDeliveryAddress(enderecoInformado)) {
          enderecoFinalPedido = await recordClientAddress(clientRecord.id, enderecoInformado);
        } else if (isValidDeliveryAddress(clientRecord.endereco)) {
          enderecoFinalPedido = cleanAddressText(clientRecord.endereco);
        }
      }

      let subtotalCalculado = 0;
      const orderItemsData: any[] = [];

      for (const item of itens) {
        const rawQtd = Number(item.quantidade);
        const qtd = Number.isFinite(rawQtd) && rawQtd > 0 ? rawQtd : 1;
        const rawPreco = Number(item.precoUnitario);
        const precoUnit = Number.isFinite(rawPreco) && rawPreco >= 0 ? rawPreco : 0;
        const itemSubtotal = Math.round(qtd * precoUnit * 100) / 100;
        subtotalCalculado = Math.round((subtotalCalculado + itemSubtotal) * 100) / 100;

        orderItemsData.push({
          produtoId: item.produtoId || null,
          nomeProduto: item.nomeProduto || 'Produto Personalizado',
          unidade: item.unidade || 'Unidade',
          precoUnitario: precoUnit,
          quantidade: qtd,
          subtotal: itemSubtotal,
          observacao: item.observacao || null,
        });
      }

      const rawTaxa = Number(taxaEntrega);
      const taxa = tipoEntrega === 'RETIRADA' ? 0 : Number.isFinite(rawTaxa) && rawTaxa >= 0 ? rawTaxa : 0;
      const totalCalculado = Math.round((subtotalCalculado + taxa) * 100) / 100;
      const valorSinal = computeDeposit(totalCalculado, settings?.percentualSinal);

      const novoPedido = await createOrderWithUniqueNumber((numero) =>
        prisma.order.create({
          data: {
            numero,
            clienteId: clientRecord.id,
            status: 'CONFIRMADO',
            origem: 'MANUAL',
            tipoEntrega,
            enderecoEntrega: enderecoFinalPedido,
            dataHoraEntrega: new Date(dataHoraEntrega || Date.now()),
            taxaEntrega: taxa,
            subtotal: subtotalCalculado,
            total: totalCalculado,
            formaPagamento,
            statusPagamento,
            valorSinal,
            observacoesGerais,
            trackingToken: crypto.randomBytes(16).toString('hex'),
            itens: { create: orderItemsData },
          },
          include: ORDER_INCLUDE,
        })
      );

      sseService.broadcast('NEW_ORDER', novoPedido);
      return res.status(201).json(novoPedido);
    } catch (error) {
      console.error('Erro ao criar pedido manual:', error);
      return res.status(500).json({ error: 'Erro ao criar pedido' });
    }
  },

  async atualizarPedido(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const {
        tipoEntrega,
        dataHoraEntrega,
        taxaEntrega,
        formaPagamento,
        observacoesGerais,
        enderecoCliente,
        itens,
      } = req.body;

      const existing = await prisma.order.findUnique({
        where: { id },
        include: { itens: true, cliente: true },
      });
      if (!existing) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }

      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });

      const nextTipo = tipoEntrega || existing.tipoEntrega;
      let nextSubtotal = existing.subtotal;
      let replaceItems: any[] | null = null;

      if (Array.isArray(itens) && itens.length > 0) {
        nextSubtotal = 0;
        replaceItems = [];
        for (const item of itens) {
          const rawQtd = Number(item.quantidade);
          const qtd = Number.isFinite(rawQtd) && rawQtd > 0 ? rawQtd : 1;
          const rawPreco = Number(item.precoUnitario);
          const precoUnit = Number.isFinite(rawPreco) && rawPreco >= 0 ? rawPreco : 0;
          const itemSub = Math.round(qtd * precoUnit * 100) / 100;
          nextSubtotal = Math.round((nextSubtotal + itemSub) * 100) / 100;
          replaceItems.push({
            produtoId: item.produtoId || null,
            nomeProduto: item.nomeProduto || 'Produto',
            unidade: item.unidade || 'Unidade',
            precoUnitario: precoUnit,
            quantidade: qtd,
            subtotal: itemSub,
            observacao: item.observacao || null,
          });
        }
      }

      const rawTaxa = taxaEntrega !== undefined ? Number(taxaEntrega) : existing.taxaEntrega;
      const nextTaxa = nextTipo === 'RETIRADA' ? 0 : Number.isFinite(rawTaxa) && rawTaxa >= 0 ? rawTaxa : 0;
      const nextTotal = Math.round((nextSubtotal + nextTaxa) * 100) / 100;
      const nextSinal = computeDeposit(nextTotal, settings?.percentualSinal);

      const updateData: any = {
        tipoEntrega: nextTipo,
        taxaEntrega: nextTaxa,
        subtotal: nextSubtotal,
        total: nextTotal,
        valorSinal: nextSinal,
      };

      if (enderecoCliente !== undefined) {
        const cleaned = cleanAddressText(enderecoCliente);
        if (nextTipo === 'RETIRADA') {
          updateData.enderecoEntrega = null;
        } else if (isValidDeliveryAddress(cleaned)) {
          await recordClientAddress(existing.clienteId, cleaned);
          updateData.enderecoEntrega = cleaned;
        } else {
          updateData.enderecoEntrega = cleaned || null;
        }
      }

      if (dataHoraEntrega) {
        const parsedDate = new Date(dataHoraEntrega);
        if (!isNaN(parsedDate.getTime())) updateData.dataHoraEntrega = parsedDate;
      }
      if (formaPagamento) updateData.formaPagamento = formaPagamento;
      if (observacoesGerais !== undefined) updateData.observacoesGerais = observacoesGerais || null;

      if (replaceItems) {
        await prisma.orderItem.deleteMany({ where: { pedidoId: id } });
        updateData.itens = { create: replaceItems };
      }

      const atualizado = await prisma.order.update({
        where: { id },
        data: updateData,
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);
      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao atualizar pedido:', error);
      return res.status(500).json({ error: 'Erro ao atualizar pedido' });
    }
  },

  async atualizarStatus(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!VALID_STATUS.has(status)) {
        return res.status(400).json({ error: 'Status inválido' });
      }

      const pedidoValido = await prisma.order.findUnique({ where: { id } });
      if (!pedidoValido) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }

      // Garante que qualquer cancelamento de pedido já pago passe pela fila AGUARDANDO_ESTORNO
      let targetStatus = status;
      const extraData: any = {};

      if (status === 'CANCELADO' && pedidoValido.status !== 'CANCELADO') {
        const valorPago = computePaidAmount(pedidoValido);
        if (valorPago > 0 && pedidoValido.statusPagamento !== 'ESTORNADO') {
          targetStatus = 'AGUARDANDO_ESTORNO';
          extraData.statusPagamento = 'ESTORNO_PENDENTE';
          extraData.valorDevolucao = valorPago;
          extraData.canceladoEm = pedidoValido.canceladoEm || new Date();
          extraData.canceladoPor = pedidoValido.canceladoPor || 'LOJA';
          extraData.statusAnteriorCancelamento =
            pedidoValido.statusAnteriorCancelamento || pedidoValido.status;
          extraData.driverLat = null;
          extraData.driverLng = null;
        } else {
          extraData.canceladoEm = pedidoValido.canceladoEm || new Date();
          extraData.canceladoPor = pedidoValido.canceladoPor || 'LOJA';
          extraData.statusAnteriorCancelamento =
            pedidoValido.statusAnteriorCancelamento || pedidoValido.status;
          extraData.driverLat = null;
          extraData.driverLng = null;
        }
      }

      const statusMudou = pedidoValido.status !== targetStatus;

      const pedidoAtualizado = await prisma.order.update({
        where: { id },
        data: {
          status: targetStatus,
          ...(targetStatus === 'CONCLUIDO' ? { entregueEm: new Date(), driverLat: null, driverLng: null } : {}),
          ...extraData,
        },
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', pedidoAtualizado);
      emitTrackingUpdate(pedidoAtualizado.trackingToken);

      if (statusMudou) {
        evolutionService.notifyOrderStatus(id, targetStatus).catch((err) =>
          console.error('Erro ao disparar notificação Evolution:', err)
        );
      }

      return res.json(pedidoAtualizado);
    } catch (error) {
      console.error('Erro ao atualizar status:', error);
      return res.status(500).json({ error: 'Erro ao atualizar status' });
    }
  },

  async cancelarPedido(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const motivoLimpo = String(req.body?.motivo || '').trim();
      const chavePixLimpa = String(req.body?.chavePixEstorno || req.body?.chavePix || '').trim();

      const existing = await prisma.order.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }
      if (existing.status === 'CANCELADO') {
        return res.status(400).json({ error: 'Este pedido já está cancelado.' });
      }
      if (existing.status === 'AGUARDANDO_ESTORNO') {
        return res.status(400).json({ error: 'Este pedido já está na fila de Devolução / Estorno.' });
      }

      const valorPago = computePaidAmount(existing);
      const precisaEstorno = valorPago > 0;
      const targetStatus = precisaEstorno ? 'AGUARDANDO_ESTORNO' : 'CANCELADO';

      const notaCancelamento = `[Cancelado pela loja em ${formatNowBr()}${
        motivoLimpo ? ` — Motivo: ${motivoLimpo}` : ''
      }${precisaEstorno ? ` — Devolução pendente: ${formatBRL(valorPago)}` : ''}${
        chavePixLimpa ? ` — Chave Pix: ${chavePixLimpa}` : ''
      }]`;

      const obsAtualizadas = existing.observacoesGerais
        ? `${existing.observacoesGerais}\n${notaCancelamento}`
        : notaCancelamento;

      const atualizado = await prisma.order.update({
        where: { id },
        data: {
          status: targetStatus,
          statusPagamento: precisaEstorno ? 'ESTORNO_PENDENTE' : existing.statusPagamento,
          valorDevolucao: precisaEstorno ? valorPago : 0,
          canceladoEm: new Date(),
          canceladoPor: 'LOJA',
          motivoCancelamento: motivoLimpo || null,
          statusAnteriorCancelamento: existing.status,
          chavePixEstorno: chavePixLimpa || existing.chavePixEstorno || null,
          driverLat: null,
          driverLng: null,
          observacoesGerais: obsAtualizadas,
        },
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);

      evolutionService.notifyOrderStatus(id, targetStatus).catch((err) =>
        console.error('Erro ao disparar notificação de cancelamento Evolution:', err)
      );

      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao cancelar pedido:', error);
      return res.status(500).json({ error: 'Erro ao cancelar pedido' });
    }
  },

  async atualizarEstorno(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const chavePixLimpa =
        req.body?.chavePixEstorno !== undefined
          ? String(req.body.chavePixEstorno || '').trim()
          : undefined;
      const estornoObsLimpa =
        req.body?.estornoObs !== undefined ? String(req.body.estornoObs || '').trim() : undefined;

      const existing = await prisma.order.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }

      const data: any = {};
      if (chavePixLimpa !== undefined) data.chavePixEstorno = chavePixLimpa || null;
      if (estornoObsLimpa !== undefined) data.estornoObs = estornoObsLimpa || null;

      const atualizado = await prisma.order.update({
        where: { id },
        data,
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);
      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao atualizar dados de estorno:', error);
      return res.status(500).json({ error: 'Erro ao atualizar dados de estorno' });
    }
  },

  async confirmarEstorno(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const chavePixLimpa =
        req.body?.chavePixEstorno !== undefined
          ? String(req.body.chavePixEstorno || '').trim()
          : undefined;
      const estornoObsLimpa = String(req.body?.estornoObs || '').trim();

      const existing = await prisma.order.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }
      if (existing.status !== 'AGUARDANDO_ESTORNO') {
        return res.status(400).json({ error: 'Este pedido não está aguardando estorno.' });
      }

      const chaveFinal = chavePixLimpa !== undefined ? chavePixLimpa || null : existing.chavePixEstorno;
      const obsFinal = estornoObsLimpa || existing.estornoObs || null;
      const valorDevolvido = existing.valorDevolucao > 0 ? existing.valorDevolucao : computePaidAmount(existing);

      const notaEstorno = `[Devolução/Estorno de ${formatBRL(valorDevolvido)} confirmado em ${formatNowBr()}${
        chaveFinal ? ` — Chave Pix: ${chaveFinal}` : ''
      }${obsFinal ? ` — Obs: ${obsFinal}` : ''}]`;

      const obsAtualizadas = existing.observacoesGerais
        ? `${existing.observacoesGerais}\n${notaEstorno}`
        : notaEstorno;

      const atualizado = await prisma.order.update({
        where: { id },
        data: {
          status: 'CANCELADO',
          statusPagamento: 'ESTORNADO',
          valorDevolucao: valorDevolvido,
          chavePixEstorno: chaveFinal,
          estornoObs: obsFinal,
          estornadoEm: new Date(),
          observacoesGerais: obsAtualizadas,
        },
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);

      evolutionService.notifyRefundCompleted(id).catch((err) =>
        console.error('Erro ao notificar cliente sobre estorno concluído:', err)
      );

      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao confirmar estorno:', error);
      return res.status(500).json({ error: 'Erro ao confirmar devolução/estorno' });
    }
  },

  async atualizarPagamento(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { statusPagamento, formaPagamento } = req.body;

      if (statusPagamento && !VALID_PAYMENT_STATUS.has(statusPagamento)) {
        return res.status(400).json({ error: 'Status de pagamento inválido' });
      }

      const pedidoAnterior = await prisma.order.findUnique({ where: { id } });
      if (!pedidoAnterior) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }

      const data: any = {};
      if (statusPagamento) data.statusPagamento = statusPagamento;
      if (formaPagamento) data.formaPagamento = formaPagamento;

      const pagamentoMudou = Boolean(statusPagamento && pedidoAnterior.statusPagamento !== statusPagamento);

      const pedidoAtualizado = await prisma.order.update({
        where: { id },
        data,
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', pedidoAtualizado);
      emitTrackingUpdate(pedidoAtualizado.trackingToken);

      if (pagamentoMudou && (statusPagamento === 'SINAL_PAGO' || statusPagamento === 'PAGO_INTEGRAL')) {
        evolutionService.notifyPaymentStatus(id, statusPagamento).catch((err) =>
          console.error('Erro ao disparar notificação de pagamento Evolution:', err)
        );
      }

      return res.json(pedidoAtualizado);
    } catch (error) {
      console.error('Erro ao atualizar pagamento:', error);
      return res.status(500).json({ error: 'Erro ao atualizar pagamento' });
    }
  },

  async despacharEntrega(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { entregadorId, telefoneEntregador, enviarWhatsApp = true } = req.body || {};

      const existing = await prisma.order.findUnique({
        where: { id },
        include: ORDER_INCLUDE,
      });
      if (!existing) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }
      if (
        existing.status === 'CANCELADO' ||
        existing.status === 'AGUARDANDO_ESTORNO' ||
        existing.status === 'CONCLUIDO'
      ) {
        return res.status(400).json({ error: 'Este pedido já foi concluído ou cancelado.' });
      }

      let courier = null as { id: string; nome: string; telefone: string } | null;
      if (entregadorId) {
        courier = await prisma.courier.findUnique({ where: { id: String(entregadorId) } });
      }

      const token =
        existing.deliveryToken && existing.deliveryTokenExp && new Date(existing.deliveryTokenExp) > new Date()
          ? existing.deliveryToken
          : crypto.randomBytes(16).toString('hex');
      const tokenExp = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const statusMudouParaEntrega = existing.status !== 'PRONTO_ENTREGA';
      const atualizado = await prisma.order.update({
        where: { id },
        data: {
          status: 'PRONTO_ENTREGA',
          entregadorId: courier ? courier.id : existing.entregadorId,
          deliveryToken: token,
          deliveryTokenExp: tokenExp,
          despachadoEm: new Date(),
        },
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);

      // Se mudou o status para PRONTO_ENTREGA agora, avisa o cliente (como já ocorre no Kanban)
      if (statusMudouParaEntrega) {
        evolutionService.notifyOrderStatus(id, 'PRONTO_ENTREGA').catch((err) =>
          console.error('Erro ao notificar cliente no despacho:', err)
        );
      }

      const publicBase = (process.env.CORS_ORIGIN || 'https://delivery.klynner.com.br')
        .split(',')[0]
        .trim()
        .replace(/\/$/, '');
      const deliveryLink = `${publicBase}/entrega/${token}`;

      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
      const nomeLoja = settings?.nomeLoja || 'Nossa Loja';
      const endereco = atualizado.enderecoEntrega || atualizado.cliente.endereco || 'Endereço não informado';
      const valorACobrar =
        atualizado.statusPagamento === 'PAGO_INTEGRAL'
          ? 0
          : atualizado.statusPagamento === 'SINAL_PAGO'
          ? Math.max(0, Math.round((atualizado.total - atualizado.valorSinal) * 100) / 100)
          : atualizado.total;

      const phoneDest = String(courier?.telefone || telefoneEntregador || '').replace(/\D/g, '');
      let whatsappEnviado = false;
      let whatsappMotivo: string | undefined;

      if (enviarWhatsApp && phoneDest.length >= 10) {
        const msgEntregador =
          `🛵 *Nova Entrega — ${nomeLoja}*\n\n` +
          `📦 *Pedido:* ${atualizado.numero}\n` +
          `👤 *Cliente:* ${atualizado.cliente.nome}\n` +
          `📍 *Endereço:* ${endereco}\n` +
          `💰 *Cobrança na entrega:* ${
            valorACobrar <= 0
              ? '✅ *100% PAGO* (não cobrar nada)'
              : `⚠️ *Cobrar ${formatBRL(valorACobrar)}* (${atualizado.formaPagamento})`
          }\n\n` +
          `👉 *Abra o link abaixo para ver o mapa, confirmar a entrega ou avisar a loja sobre qualquer imprevisto:*\n` +
          `${deliveryLink}`;

        const resWa = await evolutionService.sendDirectMessage(phoneDest, msgEntregador);
        whatsappEnviado = resWa.sent;
        whatsappMotivo = resWa.reason;
      }

      return res.json({
        pedido: atualizado,
        deliveryLink,
        whatsappEnviado,
        whatsappMotivo,
      });
    } catch (error) {
      console.error('Erro ao despachar entrega:', error);
      return res.status(500).json({ error: 'Erro ao despachar entrega' });
    }
  },

  async notificarOcorrenciaCliente(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const customMsg = String(req.body?.mensagem || '').trim();

      const order = await prisma.order.findUnique({
        where: { id },
        include: ORDER_INCLUDE,
      });
      if (!order) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }
      if (!order.cliente?.telefone) {
        return res.status(400).json({ error: 'Cliente sem telefone cadastrado.' });
      }

      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
      const nomeLoja = settings?.nomeLoja || 'Nossa Loja';

      const textoFinal =
        customMsg ||
        `Olá, *${order.cliente.nome}*! Aqui é da *${nomeLoja}* sobre a entrega do seu pedido *${order.numero}*.\n\n` +
          `Nosso entregador nos avisou sobre um imprevisto: *${order.ocorrenciaMotivo || 'dificuldade na entrega'}*` +
          `${order.ocorrenciaObs ? ` (${order.ocorrenciaObs})` : ''}.\n\n` +
          `Por favor, pode nos responder por aqui para combinarmos rapidinho?`;

      const waRes = await evolutionService.sendDirectMessage(order.cliente.telefone, textoFinal);
      if (!waRes.sent) {
        return res.status(502).json({ error: `Falha ao enviar WhatsApp (${waRes.reason || 'erro'})` });
      }

      const agoraBr = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date());
      const nota = `[Loja avisou cliente sobre ocorrência via WhatsApp em ${agoraBr}]`;
      const atualizado = await prisma.order.update({
        where: { id },
        data: {
          observacoesGerais: order.observacoesGerais ? `${order.observacoesGerais}\n${nota}` : nota,
        },
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      return res.json({ success: true, sent: true, pedido: atualizado });
    } catch (error) {
      console.error('Erro ao notificar cliente sobre ocorrência:', error);
      return res.status(500).json({ error: 'Erro ao enviar aviso ao cliente' });
    }
  },

  async resolverOcorrencia(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const atualizado = await prisma.order.update({
        where: { id },
        data: { ocorrenciaResolvida: true },
        include: ORDER_INCLUDE,
      });
      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);
      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao resolver ocorrência:', error);
      return res.status(500).json({ error: 'Erro ao marcar ocorrência como resolvida' });
    }
  },

  async excluir(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await prisma.orderItem.deleteMany({ where: { pedidoId: id } });
      await prisma.order.delete({ where: { id } });

      sseService.broadcast('ORDER_DELETED', { id });
      return res.json({ success: true, message: 'Pedido excluído com sucesso' });
    } catch (error) {
      console.error('Erro ao excluir pedido:', error);
      return res.status(500).json({ error: 'Erro ao excluir pedido' });
    }
  },

  async listaProducao(req: Request, res: Response) {
    try {
      const { periodo = 'hoje', incluirOrcamentos } = req.query;

      const agora = new Date();
      let inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 0, 0, 0);
      let fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59, 999);

      if (periodo === 'amanha') {
        inicio.setDate(inicio.getDate() + 1);
        fim.setDate(fim.getDate() + 1);
      } else if (periodo === 'proximos_7_dias') {
        fim.setDate(fim.getDate() + 7);
      } else if (periodo === 'todos') {
        inicio = new Date(2020, 0, 1);
        fim = new Date(2099, 11, 31, 23, 59, 59, 999);
      }

      const statuses =
        incluirOrcamentos === 'true'
          ? ['CONFIRMADO', 'EM_PRODUCAO', 'NOVO_ORCAMENTO']
          : ['CONFIRMADO', 'EM_PRODUCAO'];

      const pedidos = await prisma.order.findMany({
        where: {
          status: { in: statuses },
          dataHoraEntrega: { gte: inicio, lte: fim },
        },
        include: { cliente: true, itens: true },
        orderBy: { dataHoraEntrega: 'asc' },
      });

      const consolidadoMap: Record<string, any> = {};
      pedidos.forEach((p) => {
        p.itens.forEach((item) => {
          const key = `${item.nomeProduto}___${item.unidade}`;
          if (!consolidadoMap[key]) {
            consolidadoMap[key] = {
              nomeProduto: item.nomeProduto,
              unidade: item.unidade,
              quantidadeTotal: 0,
              pedidosRef: [],
            };
          }
          consolidadoMap[key].quantidadeTotal += item.quantidade;
          consolidadoMap[key].pedidosRef.push({
            pedidoNumero: p.numero,
            clienteNome: p.cliente.nome,
            quantidade: item.quantidade,
            dataHoraEntrega: p.dataHoraEntrega.toISOString(),
            observacao: item.observacao,
          });
        });
      });

      const itensConsolidados = Object.values(consolidadoMap).sort(
        (a: any, b: any) => b.quantidadeTotal - a.quantidadeTotal
      );

      return res.json({
        periodo,
        totalPedidosEnvolvidos: pedidos.length,
        dataInicio: inicio,
        dataFim: fim,
        itensConsolidados,
        pedidos,
      });
    } catch (error) {
      console.error('Erro ao gerar lista de produção:', error);
      return res.status(500).json({ error: 'Erro ao consolidar produção' });
    }
  },
};
