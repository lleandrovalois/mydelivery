import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { sseService } from '../services/sseService.js';
import { evolutionService } from '../services/evolutionService.js';
import { emitTrackingUpdate } from './trackingController.js';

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

function formatNowBr(): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function computeAmountToCollect(order: { total: number; valorSinal: number; statusPagamento: string }): number {
  if (order.statusPagamento === 'PAGO_INTEGRAL') return 0;
  if (order.statusPagamento === 'SINAL_PAGO') {
    return Math.max(0, Math.round((order.total - order.valorSinal) * 100) / 100);
  }
  return Math.max(0, Math.round(order.total * 100) / 100);
}

export const deliveryController = {
  async obterPorToken(req: Request, res: Response) {
    try {
      const token = String(req.params.token || '').trim();
      if (token.length < 16) {
        return res.status(404).json({ error: 'Link de entrega inválido.' });
      }

      const [order, settings] = await Promise.all([
        prisma.order.findUnique({
          where: { deliveryToken: token },
          include: {
            cliente: { select: { nome: true, telefone: true, endereco: true } },
            entregador: { select: { id: true, nome: true, telefone: true } },
            itens: {
              select: {
                nomeProduto: true,
                unidade: true,
                quantidade: true,
                observacao: true,
              },
            },
          },
        }),
        prisma.storeSettings.findUnique({ where: { id: 'default' } }),
      ]);

      if (!order) {
        return res.status(404).json({ error: 'Link de entrega não encontrado ou expirado.' });
      }

      const expired = Boolean(
        order.deliveryTokenExp && new Date(order.deliveryTokenExp) < new Date() && order.status !== 'CONCLUIDO'
      );
      if (expired) {
        return res.status(410).json({ error: 'Este link de entrega expirou. Solicite um novo link à loja.' });
      }

      return res.json({
        id: order.id,
        numero: order.numero,
        status: order.status,
        tipoEntrega: order.tipoEntrega,
        enderecoEntrega: order.enderecoEntrega || order.cliente.endereco || '',
        dataHoraEntrega: order.dataHoraEntrega,
        total: order.total,
        valorSinal: order.valorSinal,
        statusPagamento: order.statusPagamento,
        formaPagamento: order.formaPagamento,
        valorACobrar: computeAmountToCollect(order),
        observacoesGerais: order.observacoesGerais,
        cliente: {
          nome: order.cliente.nome,
          telefone: order.cliente.telefone,
        },
        entregador: order.entregador ? { nome: order.entregador.nome } : null,
        itens: order.itens,
        despachadoEm: order.despachadoEm,
        entregueEm: order.entregueEm,
        ocorrencia: order.ocorrenciaMotivo
          ? {
              motivo: order.ocorrenciaMotivo,
              observacao: order.ocorrenciaObs,
              em: order.ocorrenciaEm,
              resolvida: order.ocorrenciaResolvida,
            }
          : null,
        loja: {
          nomeLoja: settings?.nomeLoja || 'Nossa Loja',
          telefoneLoja: settings?.telefoneLoja || '',
        },
      });
    } catch (error) {
      console.error('Erro ao consultar entrega por token:', error);
      return res.status(500).json({ error: 'Erro ao carregar dados da entrega' });
    }
  },

  async concluirPorToken(req: Request, res: Response) {
    try {
      const token = String(req.params.token || '').trim();
      const observacao = String(req.body?.observacao || '').trim();

      const order = await prisma.order.findUnique({
        where: { deliveryToken: token },
        include: { entregador: true, cliente: true },
      });

      if (!order) {
        return res.status(404).json({ error: 'Link de entrega não encontrado.' });
      }
      if (order.status === 'CANCELADO' || order.status === 'AGUARDANDO_ESTORNO') {
        return res.status(400).json({ error: 'Este pedido foi cancelado.' });
      }
      if (order.status === 'CONCLUIDO') {
        return res.json({
          success: true,
          jaConcluido: true,
          mensagem: `Pedido ${order.numero} já havia sido marcado como entregue!`,
          entregueEm: order.entregueEm,
        });
      }
      if (order.deliveryTokenExp && new Date(order.deliveryTokenExp) < new Date()) {
        return res.status(410).json({ error: 'Este link de entrega expirou.' });
      }

      const entregadorNome = order.entregador?.nome || 'Entregador';
      const nota = `[Entrega concluída por ${entregadorNome} em ${formatNowBr()}${observacao ? ` — ${observacao}` : ''}]`;
      const obsAtualizadas = order.observacoesGerais ? `${order.observacoesGerais}\n${nota}` : nota;
      const agora = new Date();

      const atualizado = await prisma.order.update({
        where: { id: order.id },
        data: {
          status: 'CONCLUIDO',
          entregueEm: agora,
          driverLat: null,
          driverLng: null,
          ocorrenciaResolvida: true,
          observacoesGerais: obsAtualizadas,
        },
        include: ORDER_INCLUDE,
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);
      sseService.broadcast('DELIVERY_COMPLETED', {
        id: atualizado.id,
        numero: atualizado.numero,
        clienteNome: atualizado.cliente.nome,
        entregadorNome,
        observacao: observacao || null,
        entregueEm: agora.toISOString(),
      });

      // Notifica o cliente no WhatsApp que o pedido foi entregue
      evolutionService.notifyOrderStatus(order.id, 'CONCLUIDO').catch((err) =>
        console.error('Erro ao notificar cliente sobre entrega concluída:', err)
      );

      console.log(`[Entrega] Pedido ${atualizado.numero} marcado como CONCLUIDO por ${entregadorNome}`);

      return res.json({
        success: true,
        mensagem: `Entrega do pedido ${atualizado.numero} confirmada com sucesso! A loja e o cliente foram avisados.`,
        entregueEm: agora.toISOString(),
      });
    } catch (error) {
      console.error('Erro ao concluir entrega por token:', error);
      return res.status(500).json({ error: 'Erro ao confirmar entrega' });
    }
  },

  async reportarOcorrenciaPorToken(req: Request, res: Response) {
    try {
      const token = String(req.params.token || '').trim();
      const motivo = String(req.body?.motivo || '').trim();
      const observacao = String(req.body?.observacao || '').trim();

      if (!motivo) {
        return res.status(400).json({ error: 'Selecione ou informe o motivo da ocorrência.' });
      }

      const order = await prisma.order.findUnique({
        where: { deliveryToken: token },
        include: { entregador: true, cliente: true },
      });

      if (!order) {
        return res.status(404).json({ error: 'Link de entrega não encontrado.' });
      }
      if (order.status === 'CANCELADO' || order.status === 'AGUARDANDO_ESTORNO' || order.status === 'CONCLUIDO') {
        return res.status(400).json({ error: 'Este pedido já foi finalizado e não aceita novas ocorrências.' });
      }
      if (order.deliveryTokenExp && new Date(order.deliveryTokenExp) < new Date()) {
        return res.status(410).json({ error: 'Este link de entrega expirou.' });
      }

      const entregadorNome = order.entregador?.nome || 'Entregador';
      const agora = new Date();
      const nota = `[OCORRÊNCIA NA ENTREGA (${entregadorNome} em ${formatNowBr()}): ${motivo}${observacao ? ` — ${observacao}` : ''}]`;
      const obsAtualizadas = order.observacoesGerais ? `${order.observacoesGerais}\n${nota}` : nota;

      const atualizado = await prisma.order.update({
        where: { id: order.id },
        data: {
          ocorrenciaMotivo: motivo,
          ocorrenciaObs: observacao || null,
          ocorrenciaEm: agora,
          ocorrenciaResolvida: false,
          observacoesGerais: obsAtualizadas,
        },
        include: ORDER_INCLUDE,
      });

      // Ocorrência vai PRIMEIRO para a loja (painel SSE em tempo real) — NÃO avisa o cliente automaticamente!
      sseService.broadcast('ORDER_UPDATED', atualizado);
      sseService.broadcast('DELIVERY_INCIDENT', {
        id: atualizado.id,
        numero: atualizado.numero,
        clienteNome: atualizado.cliente.nome,
        clienteTelefone: atualizado.cliente.telefone,
        entregadorNome,
        entregadorTelefone: order.entregador?.telefone || null,
        motivo,
        observacao: observacao || null,
        ocorrenciaEm: agora.toISOString(),
      });

      console.log(`[Entrega] OCORRÊNCIA no pedido ${atualizado.numero} (${entregadorNome}): ${motivo}`);

      return res.json({
        success: true,
        mensagem: 'Ocorrência enviada imediatamente para a loja! Aguarde o retorno da equipe.',
        ocorrencia: {
          motivo,
          observacao: observacao || null,
          em: agora.toISOString(),
          resolvida: false,
        },
      });
    } catch (error) {
      console.error('Erro ao registrar ocorrência de entrega:', error);
      return res.status(500).json({ error: 'Erro ao registrar ocorrência' });
    }
  },

  async atualizarLocalizacaoPorToken(req: Request, res: Response) {
    try {
      const token = String(req.params.token || '').trim();
      const lat = Number(req.body?.lat);
      const lng = Number(req.body?.lng);

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return res.status(400).json({ error: 'Coordenadas inválidas.' });
      }

      const order = await prisma.order.findUnique({
        where: { deliveryToken: token },
        select: { id: true, status: true, deliveryTokenExp: true, trackingToken: true },
      });

      if (!order) {
        return res.status(404).json({ error: 'Link de entrega não encontrado.' });
      }
      if (order.status === 'CONCLUIDO' || order.status === 'CANCELADO') {
        return res.status(400).json({ error: 'Entrega já finalizada.' });
      }
      if (order.deliveryTokenExp && new Date(order.deliveryTokenExp) < new Date()) {
        return res.status(410).json({ error: 'Link expirado.' });
      }

      const now = new Date();
      await prisma.order.update({
        where: { id: order.id },
        data: {
          driverLat: lat,
          driverLng: lng,
          driverLocAt: now,
        },
      });

      emitTrackingUpdate(order.trackingToken);
      return res.json({ success: true, updatedAt: now.toISOString() });
    } catch (error) {
      console.error('Erro ao atualizar localização do entregador:', error);
      return res.status(500).json({ error: 'Erro ao atualizar localização' });
    }
  },
};
