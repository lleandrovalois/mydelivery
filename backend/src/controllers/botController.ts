import crypto from 'crypto';
import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { sseService } from '../services/sseService.js';
import { isGlobalBotPaused } from './settingsController.js';
import { buildTrackingUrl, emitTrackingUpdate } from './trackingController.js';
import {
  buildExactPhoneVariants,
  cleanAddressText,
  computeDeposit,
  computePaidAmount,
  createOrderWithUniqueNumber,
  extractOrderNumberInt,
  formatBRL,
  getClientRecentAddresses,
  isValidDeliveryAddress,
  normalizeText,
  parseTaxasPorBairro,
  recordClientAddress,
  resolveDeliveryFee,
} from '../utils/orderHelpers.js';

function normalizePhone(phone: string): string {
  return String(phone || '').replace(/\D/g, '');
}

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

export const botController = {
  async getConfiguracoes(_req: Request, res: Response) {
    try {
      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
      const botPausado = isGlobalBotPaused(settings);
      return res.json({
        nomeLoja: settings?.nomeLoja || 'Minha Loja Delivery',
        nomeAtendenteBot: settings?.nomeAtendenteBot || 'Ana',
        telefoneLoja: settings?.telefoneLoja || '',
        chavePix: settings?.chavePix || '',
        bancoPix: settings?.bancoPix || '',
        taxaEntregaPadrao: settings?.taxaEntregaPadrao ?? 12.0,
        percentualSinal: settings?.percentualSinal ?? 50.0,
        taxasPorBairro: parseTaxasPorBairro(settings?.taxasPorBairro),
        horarioFuncionamento: settings?.horarioFuncionamento || 'Segunda a Sábado, das 08h às 19h',
        antecedenciaMinimaHoras: settings?.antecedenciaMinimaHoras ?? 24,
        mensagemBoasVindasBot: settings?.mensagemBoasVindasBot || '',
        botPausado,
        botPausadoGlobal: Boolean(settings?.botPausadoGlobal),
        botPausadoAte: settings?.botPausadoAte || null,
      });
    } catch (error) {
      console.error('Erro ao buscar configurações do bot:', error);
      return res.status(500).json({ error: 'Erro ao consultar configurações da loja' });
    }
  },

  async getCatalogo(req: Request, res: Response) {
    try {
      const categoriaQuery = typeof req.query.categoria === 'string' ? req.query.categoria.trim() : '';

      const [todosAtivos, settings] = await Promise.all([
        prisma.product.findMany({
          where: { ativo: true },
          orderBy: [{ categoria: 'asc' }, { nome: 'asc' }],
        }),
        prisma.storeSettings.findUnique({ where: { id: 'default' } }),
      ]);

      let produtos = todosAtivos;
      if (categoriaQuery) {
        const normQuery = normalizeText(categoriaQuery);
        const filtrados = todosAtivos.filter(
          (p) =>
            normalizeText(p.categoria).includes(normQuery) ||
            normalizeText(p.nome).includes(normQuery) ||
            normalizeText(p.descricao || '').includes(normQuery)
        );
        // Se o filtro encontrar resultados, usa filtrados; senão retorna todo o catálogo para o bot ajudar o cliente
        if (filtrados.length > 0) {
          produtos = filtrados;
        }
      }

      const categoriasMap: Record<string, any[]> = {};
      produtos.forEach((prod) => {
        if (!categoriasMap[prod.categoria]) {
          categoriasMap[prod.categoria] = [];
        }
        categoriasMap[prod.categoria].push({
          id: prod.id,
          nome: prod.nome,
          categoria: prod.categoria,
          unidade: prod.unidade,
          preco: prod.preco,
          descricao: prod.descricao,
        });
      });

      const catalogoAgrupado = Object.keys(categoriasMap).map((cat) => ({
        categoria: cat,
        itens: categoriasMap[cat],
      }));

      return res.json({
        loja: {
          nomeLoja: settings?.nomeLoja || 'Minha Loja Delivery',
          taxaEntregaPadrao: settings?.taxaEntregaPadrao ?? 12.0,
          taxasPorBairro: parseTaxasPorBairro(settings?.taxasPorBairro),
          percentualSinal: settings?.percentualSinal ?? 50.0,
          horarioFuncionamento: settings?.horarioFuncionamento || '',
          antecedenciaMinimaHoras: settings?.antecedenciaMinimaHoras ?? 24,
        },
        totalProdutos: produtos.length,
        categorias: catalogoAgrupado,
        produtos,
      });
    } catch (error) {
      console.error('Erro ao buscar catálogo do bot:', error);
      return res.status(500).json({ error: 'Erro ao consultar catálogo' });
    }
  },

  async getCliente(req: Request, res: Response) {
    try {
      const { telefone } = req.params;
      if (!telefone) {
        return res.status(400).json({ error: 'Telefone é obrigatório' });
      }

      const variants = buildExactPhoneVariants(telefone);
      if (variants.length === 0) {
        return res.status(400).json({ error: 'Telefone inválido' });
      }

      const [client, settings] = await Promise.all([
        prisma.client.findFirst({
          where: { telefone: { in: variants } },
          include: {
            _count: { select: { orders: true } },
            enderecos: {
              orderBy: { lastUsedAt: 'desc' },
              take: 5,
            },
            orders: {
              orderBy: { createdAt: 'desc' },
              take: 5,
              include: {
                itens: {
                  select: {
                    nomeProduto: true,
                    quantidade: true,
                    unidade: true,
                  },
                },
              },
            },
          },
        }),
        prisma.storeSettings.findUnique({ where: { id: 'default' } }),
      ]);

      const globalPaused = isGlobalBotPaused(settings);

      if (!client) {
        return res.json({
          existe: false,
          botPaused: globalPaused,
          botPausedGlobal: globalPaused,
          botPausedUntil: globalPaused ? (settings?.botPausadoAte || null) : null,
          mensagem: 'Cliente não encontrado',
        });
      }

      const now = new Date();
      const clientPaused = Boolean(client.botPausedUntil && client.botPausedUntil > now);
      const botPaused = globalPaused || clientPaused;
      const enderecosRecentes = await getClientRecentAddresses(client.id, client.endereco, 5);

      const ultimosPedidos = client.orders.map((o) => ({
        id: o.id,
        numero: o.numero,
        status: o.status,
        statusPagamento: o.statusPagamento,
        formaPagamento: o.formaPagamento,
        tipoEntrega: o.tipoEntrega,
        enderecoEntrega: o.enderecoEntrega || client.endereco || null,
        dataHoraEntrega: o.dataHoraEntrega,
        total: o.total,
        valorSinal: o.valorSinal,
        valorDevolucao: o.valorDevolucao || 0,
        chavePixEstorno: o.chavePixEstorno || null,
        estornadoEm: o.estornadoEm || null,
        linkAcompanhamento: buildTrackingUrl(o.trackingToken),
        createdAt: o.createdAt,
        itens: o.itens.map((it) => `${it.quantidade}x ${it.nomeProduto}`),
      }));

      const pedidosAtivos = ultimosPedidos.filter(
        (o) => o.status !== 'CONCLUIDO' && o.status !== 'CANCELADO' && o.status !== 'AGUARDANDO_ESTORNO'
      );

      const pedidosAguardandoEstorno = ultimosPedidos.filter(
        (o) => o.status === 'AGUARDANDO_ESTORNO'
      );

      return res.json({
        existe: true,
        botPaused,
        botPausedGlobal: globalPaused,
        botPausedUntil: clientPaused ? client.botPausedUntil : (globalPaused ? (settings?.botPausadoAte || null) : null),
        cliente: {
          id: client.id,
          nome: client.nome,
          telefone: client.telefone,
          ultimoEndereco: enderecosRecentes[0] || client.endereco || null,
          enderecosRecentes,
          bairro: client.bairro,
          cidade: client.cidade,
          totalPedidos: client._count?.orders ?? client.orders.length,
          ultimosPedidos,
          pedidosAtivos,
          pedidosAguardandoEstorno,
        },
      });
    } catch (error) {
      console.error('Erro ao buscar cliente do bot:', error);
      return res.status(500).json({ error: 'Erro ao consultar cliente' });
    }
  },

  async pausarBotCliente(req: Request, res: Response) {
    try {
      const { telefone } = req.params;
      const minutosRaw = Number(req.body?.minutos ?? 45);
      const minutos = Number.isFinite(minutosRaw) ? Math.min(1440, Math.max(0, minutosRaw)) : 45;

      const cleanPhone = normalizePhone(telefone);
      if (cleanPhone.length < 10) {
        return res.status(400).json({ error: 'Telefone inválido' });
      }

      const variants = buildExactPhoneVariants(cleanPhone);
      const pauseUntil = minutos > 0 ? new Date(Date.now() + minutos * 60 * 1000) : null;

      let client = await prisma.client.findFirst({ where: { telefone: { in: variants } } });
      if (client) {
        client = await prisma.client.update({
          where: { id: client.id },
          data: { botPausedUntil: pauseUntil },
        });
      } else if (minutos > 0) {
        client = await prisma.client.create({
          data: {
            nome: String(req.body?.nome || 'Cliente WhatsApp').trim(),
            telefone: cleanPhone,
            botPausedUntil: pauseUntil,
          },
        });
      }

      return res.json({
        success: true,
        botPaused: Boolean(pauseUntil),
        botPausedUntil: pauseUntil,
      });
    } catch (error) {
      console.error('Erro ao pausar bot para cliente:', error);
      return res.status(500).json({ error: 'Erro ao atualizar pausa do bot' });
    }
  },

  async registrarAlertaMidia(req: Request, res: Response) {
    try {
      const {
        telefone,
        nome,
        tipoMidia,
        legenda,
        categoria,
        valorIdentificado,
        pedidoNumero,
        destinatario,
        dataHoraComprovante,
        alertas,
        resumo,
      } = req.body || {};

      const valorNum =
        valorIdentificado !== undefined && valorIdentificado !== null && Number.isFinite(Number(valorIdentificado))
          ? Number(valorIdentificado)
          : null;

      const payload = {
        telefone: normalizePhone(telefone || ''),
        nome: String(nome || 'Cliente').trim(),
        tipoMidia: String(tipoMidia || 'midia'),
        legenda: legenda ? String(legenda).trim() : null,
        categoria: categoria ? String(categoria).trim() : 'MIDIA_GERAL',
        valorIdentificado: valorNum,
        pedidoNumero: pedidoNumero ? String(pedidoNumero).trim() : null,
        destinatario: destinatario ? String(destinatario).trim() : null,
        dataHoraComprovante: dataHoraComprovante ? String(dataHoraComprovante).trim() : null,
        alertas: Array.isArray(alertas) ? alertas.map((a: any) => String(a)) : [],
        resumo: resumo ? String(resumo).trim() : null,
        timestamp: new Date().toISOString(),
      };
      sseService.broadcast('WHATSAPP_MEDIA', payload);
      return res.json({ success: true, alerted: true });
    } catch (error) {
      console.error('Erro ao registrar alerta de mídia:', error);
      return res.status(500).json({ error: 'Erro ao emitir alerta de mídia' });
    }
  },

  async criarPedido(req: Request, res: Response) {
    try {
      const isAdminSimulator = req.path.includes('simular-bot');
      const {
        cliente,
        nomeCliente,
        telefoneCliente,
        enderecoEntrega,
        tipoEntrega = 'ENTREGA',
        dataHoraEntrega,
        itens,
        taxaEntrega,
        formaPagamento = 'PIX',
        observacoesGerais = '',
        origem = 'WHATSAPP_BOT',
      } = req.body;

      const clienteFinal = cliente || {
        nome: nomeCliente,
        telefone: telefoneCliente,
        endereco: enderecoEntrega,
      };

      if (!clienteFinal || !clienteFinal.nome || !clienteFinal.telefone) {
        return res.status(400).json({
          error: 'Dados do cliente inválidos. Nome e telefone são obrigatórios.',
        });
      }

      const cleanPhone = normalizePhone(clienteFinal.telefone);
      if (cleanPhone.length < 10) {
        return res.status(400).json({
          error: 'Telefone do cliente inválido (informe DDD + número).',
        });
      }

      let itensList = itens;
      if (typeof itens === 'string') {
        try {
          itensList = JSON.parse(itens);
        } catch {
          itensList = [{ nome: itens, quantidade: 1 }];
        }
      }

      if (!Array.isArray(itensList)) {
        if (typeof itensList === 'object' && itensList !== null) {
          itensList = [itensList];
        } else {
          itensList = [{ nome: String(itensList || ''), quantidade: 1 }];
        }
      }

      if (itensList.length === 0) {
        return res.status(400).json({ error: 'O pedido deve conter ao menos um item.' });
      }

      const [todosProdutos, settings] = await Promise.all([
        prisma.product.findMany({ where: { ativo: true } }),
        prisma.storeSettings.findUnique({ where: { id: 'default' } }),
      ]);

      // Valida itens estritamente contra o catálogo ativo (evita alucinação ou preço R$ 0 via prompt injection)
      let subtotalCalculado = 0;
      const orderItemsData: any[] = [];
      const unmatchedItems: string[] = [];

      for (const item of itensList) {
        const rawQtd = Number(item.quantidade);
        const qtd = Number.isFinite(rawQtd) && rawQtd > 0 && rawQtd <= 1000 ? rawQtd : 1;
        const queryTerm = normalizeText(item.produtoId || item.nome || '');

        let matchedProduct = todosProdutos.find(
          (p) => p.id.toLowerCase() === queryTerm || normalizeText(p.nome) === queryTerm
        );

        if (!matchedProduct && queryTerm.length >= 3) {
          matchedProduct = todosProdutos.find(
            (p) => normalizeText(p.nome).includes(queryTerm) || queryTerm.includes(normalizeText(p.nome))
          );
        }

        if (!matchedProduct) {
          unmatchedItems.push(String(item.nome || item.produtoId || 'Item desconhecido'));
          continue;
        }

        const precoUnitario = matchedProduct.preco;
        const itemSubtotal = Math.round(precoUnitario * qtd * 100) / 100;
        subtotalCalculado = Math.round((subtotalCalculado + itemSubtotal) * 100) / 100;

        orderItemsData.push({
          produtoId: matchedProduct.id,
          nomeProduto: matchedProduct.nome,
          unidade: matchedProduct.unidade,
          precoUnitario,
          quantidade: qtd,
          subtotal: itemSubtotal,
          observacao: item.observacao ? String(item.observacao).trim() : null,
        });
      }

      if (unmatchedItems.length > 0 || orderItemsData.length === 0) {
        return res.status(400).json({
          error: 'Um ou mais itens informados não foram encontrados no catálogo ativo.',
          itensNaoEncontrados: unmatchedItems,
          produtosDisponiveis: todosProdutos.map((p) => `${p.nome} (${p.unidade}) - R$ ${p.preco.toFixed(2)}`),
        });
      }

      // Cadastro/atualização do cliente com variantes exatas de telefone
      const phoneVariants = buildExactPhoneVariants(cleanPhone);
      let clientRecord = await prisma.client.findFirst({
        where: { telefone: { in: phoneVariants } },
      });

      const tipoNorm = String(tipoEntrega || 'ENTREGA').toUpperCase() === 'RETIRADA' ? 'RETIRADA' : 'ENTREGA';
      let enderecoLimpo = cleanAddressText(clienteFinal.endereco);

      // Safeguard: se o bot enviar apenas o índice ("1".."5") da lista de endereços recentes, resolve automaticamente
      if (tipoNorm === 'ENTREGA' && clientRecord && /^#?[1-5]$/.test(enderecoLimpo)) {
        const idx = parseInt(enderecoLimpo.replace(/\D/g, ''), 10) - 1;
        const recent = await getClientRecentAddresses(clientRecord.id, clientRecord.endereco, 5);
        if (recent[idx]) {
          enderecoLimpo = recent[idx];
        }
      }

      const temEnderecoValido = tipoNorm === 'ENTREGA' && isValidDeliveryAddress(enderecoLimpo);

      if (clientRecord) {
        clientRecord = await prisma.client.update({
          where: { id: clientRecord.id },
          data: {
            nome: String(clienteFinal.nome).trim() || clientRecord.nome,
          },
        });
      } else {
        clientRecord = await prisma.client.create({
          data: {
            nome: String(clienteFinal.nome).trim(),
            telefone: cleanPhone,
            endereco: temEnderecoValido ? enderecoLimpo : null,
          },
        });
      }

      // Registra no histórico de endereços do cliente sem sobrescrever os anteriores
      let enderecoPedido: string | null = null;
      if (tipoNorm === 'ENTREGA') {
        if (temEnderecoValido) {
          enderecoPedido = await recordClientAddress(clientRecord.id, enderecoLimpo);
        } else if (isValidDeliveryAddress(clientRecord.endereco)) {
          enderecoPedido = cleanAddressText(clientRecord.endereco);
        }
      }

      // Taxa de entrega: calculada no SERVIDOR pela tabela de bairros/padrão (bot não pode zerar frete por prompt injection)
      const defaultFee = settings?.taxaEntregaPadrao ?? 12.0;
      let taxa = resolveDeliveryFee(
        tipoNorm,
        enderecoPedido || clientRecord.endereco,
        defaultFee,
        settings?.taxasPorBairro
      );

      // Apenas o simulador autenticado no painel pode sobrescrever taxa manualmente
      if (isAdminSimulator && taxaEntrega !== undefined && taxaEntrega !== null && taxaEntrega !== '') {
        const parsedTaxa = Number(taxaEntrega);
        if (Number.isFinite(parsedTaxa) && parsedTaxa >= 0) {
          taxa = tipoNorm === 'RETIRADA' ? 0 : parsedTaxa;
        }
      }

      const totalCalculado = Math.round((subtotalCalculado + taxa) * 100) / 100;
      const percentualSinal = settings?.percentualSinal ?? 50.0;
      const sinalCalculado = computeDeposit(totalCalculado, percentualSinal);

      let observacoesFinais = observacoesGerais ? String(observacoesGerais).trim() : '';
      let dataEntrega = new Date();
      if (dataHoraEntrega) {
        const parsed = new Date(dataHoraEntrega);
        if (!isNaN(parsed.getTime())) {
          dataEntrega = parsed;
        } else {
          observacoesFinais = observacoesFinais
            ? `[Horário solicitado: ${dataHoraEntrega}] ${observacoesFinais}`
            : `[Horário solicitado: ${dataHoraEntrega}]`;
        }
      } else {
        dataEntrega.setDate(dataEntrega.getDate() + 1);
      }

      const formaNorm = ['PIX', 'CARTAO', 'DINHEIRO'].includes(String(formaPagamento).toUpperCase())
        ? String(formaPagamento).toUpperCase()
        : 'PIX';

      const novoPedido = await createOrderWithUniqueNumber((numero) =>
        prisma.order.create({
          data: {
            numero,
            clienteId: clientRecord.id,
            status: 'NOVO_ORCAMENTO',
            origem: origem || 'WHATSAPP_BOT',
            tipoEntrega: tipoNorm,
            enderecoEntrega: enderecoPedido,
            dataHoraEntrega: dataEntrega,
            taxaEntrega: taxa,
            subtotal: subtotalCalculado,
            total: totalCalculado,
            formaPagamento: formaNorm,
            statusPagamento: 'PENDENTE',
            valorSinal: sinalCalculado,
            observacoesGerais: observacoesFinais || null,
            trackingToken: crypto.randomBytes(16).toString('hex'),
            itens: {
              create: orderItemsData,
            },
          },
          include: {
            cliente: {
              include: {
                enderecos: {
                  orderBy: { lastUsedAt: 'desc' },
                  take: 5,
                },
              },
            },
            entregador: true,
            itens: {
              include: { produto: true },
            },
          },
        })
      );

      sseService.broadcast('NEW_ORDER', novoPedido);

      return res.status(201).json({
        success: true,
        mensagem: 'Pedido recebido com sucesso!',
        pedido: novoPedido,
        resumo: {
          numero: novoPedido.numero,
          nomeLoja: settings?.nomeLoja || 'Minha Loja Delivery',
          cliente: clientRecord.nome,
          enderecoEntrega: enderecoPedido,
          subtotal: subtotalCalculado,
          taxaEntrega: taxa,
          total: totalCalculado,
          percentualSinal,
          valorSinal: sinalCalculado,
          chavePix: settings?.chavePix || '',
          linkAcompanhamento: buildTrackingUrl(novoPedido.trackingToken),
        },
      });
    } catch (error) {
      console.error('Erro ao criar pedido via bot:', error);
      return res.status(500).json({ error: 'Erro ao processar pedido do bot' });
    }
  },

  async cancelarPedido(req: Request, res: Response) {
    try {
      const telefoneRaw = req.body?.telefoneCliente || req.body?.telefone || '';
      const numeroRaw = req.body?.numeroPedido || req.body?.numero || req.body?.pedidoNumero || '';
      const motivoRaw = req.body?.motivo || '';

      const cleanPhone = normalizePhone(telefoneRaw);
      if (cleanPhone.length < 10) {
        return res.status(400).json({
          success: false,
          error: 'Telefone do cliente inválido para localizar o pedido.',
        });
      }

      const phoneVariants = buildExactPhoneVariants(cleanPhone);
      const client = await prisma.client.findFirst({
        where: { telefone: { in: phoneVariants } },
      });

      if (!client) {
        return res.status(404).json({
          success: false,
          error: 'Não encontramos cadastro nem pedidos vinculados a este número de telefone.',
        });
      }

      const clientOrders = await prisma.order.findMany({
        where: { clienteId: client.id },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          itens: { select: { nomeProduto: true, quantidade: true } },
        },
      });

      const pedidosAtivos = clientOrders.filter(
        (o) => o.status !== 'CONCLUIDO' && o.status !== 'CANCELADO' && o.status !== 'AGUARDANDO_ESTORNO'
      );
      const chavePixLimpa = String(req.body?.chavePixEstorno || req.body?.chavePix || '').trim();

      let targetOrder = null as (typeof clientOrders)[number] | null;
      const requestedNumInt = extractOrderNumberInt(numeroRaw);
      const requestedCleanStr = String(numeroRaw || '').trim().toLowerCase();

      if (requestedCleanStr) {
        targetOrder =
          clientOrders.find((o) => {
            if (o.numero.toLowerCase() === requestedCleanStr || o.id === requestedCleanStr) return true;
            if (requestedNumInt !== null) {
              const ordNumInt = extractOrderNumberInt(o.numero);
              return ordNumInt === requestedNumInt;
            }
            return false;
          }) || null;

        if (!targetOrder) {
          return res.status(404).json({
            success: false,
            error: `Pedido ${numeroRaw} não foi encontrado no histórico deste cliente.`,
            pedidosAtivos: pedidosAtivos.map((o) => ({
              numero: o.numero,
              status: o.status,
              total: o.total,
              itens: o.itens.map((it) => `${it.quantidade}x ${it.nomeProduto}`),
            })),
          });
        }
      } else {
        // Se informou chave Pix e já existe pedido aguardando estorno, associa a chave diretamente
        const pendenteEstorno = clientOrders.find((o) => o.status === 'AGUARDANDO_ESTORNO');
        if (pedidosAtivos.length === 0 && pendenteEstorno && chavePixLimpa) {
          targetOrder = pendenteEstorno;
        } else if (pedidosAtivos.length === 0) {
          return res.status(404).json({
            success: false,
            error: 'Não há nenhum pedido ativo para cancelar neste telefone.',
          });
        } else if (pedidosAtivos.length > 1) {
          return res.status(409).json({
            success: false,
            precisaConfirmarNumero: true,
            error: 'Você possui mais de um pedido ativo. Informe o número do pedido que deseja cancelar.',
            pedidosAtivos: pedidosAtivos.map((o) => ({
              numero: o.numero,
              status: o.status,
              total: o.total,
              itens: o.itens.map((it) => `${it.quantidade}x ${it.nomeProduto}`),
            })),
          });
        } else {
          targetOrder = pedidosAtivos[0];
        }
      }

      if (targetOrder.status === 'CANCELADO') {
        return res.json({
          success: true,
          jaCancelado: true,
          mensagem: `O pedido ${targetOrder.numero} já estava cancelado no sistema.`,
          pedido: {
            id: targetOrder.id,
            numero: targetOrder.numero,
            status: targetOrder.status,
            total: targetOrder.total,
          },
        });
      }

      if (targetOrder.status === 'AGUARDANDO_ESTORNO') {
        if (chavePixLimpa) {
          const atualizado = await prisma.order.update({
            where: { id: targetOrder.id },
            data: { chavePixEstorno: chavePixLimpa },
            include: {
              cliente: {
                include: {
                  enderecos: { orderBy: { lastUsedAt: 'desc' }, take: 5 },
                },
              },
              entregador: true,
              itens: { include: { produto: true } },
            },
          });
          sseService.broadcast('ORDER_UPDATED', atualizado);
          emitTrackingUpdate(atualizado.trackingToken);
          return res.json({
            success: true,
            precisaEstorno: true,
            chavePixRegistrada: true,
            valorDevolucao: atualizado.valorDevolucao,
            mensagem: `Chave Pix (${chavePixLimpa}) registrada para o estorno de ${formatBRL(
              atualizado.valorDevolucao
            )} do pedido ${atualizado.numero}. Nossa equipe fará a devolução em breve!`,
            pedido: {
              id: atualizado.id,
              numero: atualizado.numero,
              status: atualizado.status,
              valorDevolucao: atualizado.valorDevolucao,
              chavePixEstorno: atualizado.chavePixEstorno,
            },
          });
        }
        return res.json({
          success: true,
          jaAguardandoEstorno: true,
          precisaEstorno: true,
          valorDevolucao: targetOrder.valorDevolucao,
          chavePixRegistrada: Boolean(targetOrder.chavePixEstorno),
          mensagem: `O pedido ${targetOrder.numero} já está cancelado e na fila de devolução do valor de ${formatBRL(
            targetOrder.valorDevolucao
          )}.${
            targetOrder.chavePixEstorno
              ? ` Chave Pix registrada: ${targetOrder.chavePixEstorno}.`
              : ' Informe sua chave Pix para agilizarmos a devolução!'
          }`,
        });
      }

      if (targetOrder.status === 'CONCLUIDO') {
        return res.status(400).json({
          success: false,
          error: `O pedido ${targetOrder.numero} já foi concluído/entregue e não pode ser cancelado.`,
        });
      }

      if (targetOrder.status === 'EM_PRODUCAO' || targetOrder.status === 'PRONTO_ENTREGA') {
        const motivoLimpoHandoff = String(motivoRaw || '').trim();
        const pauseUntil = new Date(Date.now() + 30 * 60 * 1000);
        await prisma.client.update({
          where: { id: client.id },
          data: { botPausedUntil: pauseUntil },
        });

        sseService.broadcast('ORDER_CANCEL_HUMAN_REQUIRED', {
          id: targetOrder.id,
          numero: targetOrder.numero,
          status: targetOrder.status,
          clienteNome: client.nome,
          telefone: client.telefone,
          total: targetOrder.total,
          statusPagamento: targetOrder.statusPagamento,
          motivo: motivoLimpoHandoff || null,
          timestamp: new Date().toISOString(),
        });

        const etapaLabel =
          targetOrder.status === 'EM_PRODUCAO'
            ? 'já está em produção na cozinha'
            : 'já está pronto ou saiu para entrega';

        return res.status(400).json({
          success: false,
          requerAtendimentoHumano: true,
          botPausadoMinutos: 30,
          error: `O pedido ${targetOrder.numero} ${etapaLabel} e não pode ser cancelado automaticamente. Já transferimos seu atendimento e avisamos nossa equipe humana, que vai falar diretamente com você por aqui!`,
        });
      }

      const valorPago = computePaidAmount(targetOrder);
      const precisaEstorno = valorPago > 0;
      const targetStatus = precisaEstorno ? 'AGUARDANDO_ESTORNO' : 'CANCELADO';

      const motivoLimpo = String(motivoRaw || '').trim();
      const notaCancelamento = `[Cancelado pelo cliente via WhatsApp Bot em ${formatNowBr()}${
        motivoLimpo ? ` — Motivo: ${motivoLimpo}` : ''
      }${precisaEstorno ? ` — Devolução pendente: ${formatBRL(valorPago)}` : ''}${
        chavePixLimpa ? ` — Chave Pix: ${chavePixLimpa}` : ''
      }]`;
      const obsAtualizadas = targetOrder.observacoesGerais
        ? `${targetOrder.observacoesGerais}\n${notaCancelamento}`
        : notaCancelamento;

      const pedidoCancelado = await prisma.order.update({
        where: { id: targetOrder.id },
        data: {
          status: targetStatus,
          statusPagamento: precisaEstorno ? 'ESTORNO_PENDENTE' : targetOrder.statusPagamento,
          valorDevolucao: precisaEstorno ? valorPago : 0,
          canceladoEm: new Date(),
          canceladoPor: 'CLIENTE_BOT',
          motivoCancelamento: motivoLimpo || null,
          statusAnteriorCancelamento: targetOrder.status,
          chavePixEstorno: chavePixLimpa || null,
          driverLat: null,
          driverLng: null,
          observacoesGerais: obsAtualizadas,
        },
        include: {
          cliente: {
            include: {
              enderecos: {
                orderBy: { lastUsedAt: 'desc' },
                take: 5,
              },
            },
          },
          entregador: true,
          itens: {
            include: { produto: true },
          },
        },
      });

      sseService.broadcast('ORDER_UPDATED', pedidoCancelado);
      emitTrackingUpdate(pedidoCancelado.trackingToken);
      sseService.broadcast('ORDER_CANCELLED_BOT', {
        id: pedidoCancelado.id,
        numero: pedidoCancelado.numero,
        clienteNome: pedidoCancelado.cliente.nome,
        telefone: pedidoCancelado.cliente.telefone,
        motivo: motivoLimpo || null,
        precisaEstorno,
        valorDevolucao: pedidoCancelado.valorDevolucao,
        chavePixEstorno: pedidoCancelado.chavePixEstorno,
        timestamp: new Date().toISOString(),
      });

      console.log(
        `[Bot API] Pedido ${pedidoCancelado.numero} cancelado pelo cliente ${pedidoCancelado.cliente.nome} (${pedidoCancelado.cliente.telefone}) -> ${targetStatus}${
          precisaEstorno ? ` (estorno ${formatBRL(valorPago)})` : ''
        }`
      );

      return res.json({
        success: true,
        precisaEstorno,
        valorDevolucao: pedidoCancelado.valorDevolucao,
        chavePixRegistrada: Boolean(pedidoCancelado.chavePixEstorno),
        mensagem: precisaEstorno
          ? `Pedido ${pedidoCancelado.numero} cancelado com sucesso! Como já houve pagamento de ${formatBRL(
              valorPago
            )}, o pedido entrou na fila de devolução.${
              chavePixLimpa
                ? ` Sua chave Pix (${chavePixLimpa}) já foi registrada para o estorno.`
                : ' Por favor, peça ao cliente para informar a chave Pix dele para realizarmos a devolução.'
            }`
          : `Pedido ${pedidoCancelado.numero} cancelado com sucesso no sistema.`,
        pedido: {
          id: pedidoCancelado.id,
          numero: pedidoCancelado.numero,
          status: pedidoCancelado.status,
          total: pedidoCancelado.total,
          valorDevolucao: pedidoCancelado.valorDevolucao,
          chavePixEstorno: pedidoCancelado.chavePixEstorno,
        },
      });
    } catch (error) {
      console.error('Erro ao cancelar pedido via bot:', error);
      return res.status(500).json({
        success: false,
        error: 'Erro interno ao tentar cancelar o pedido no sistema.',
      });
    }
  },

  async registrarChavePixEstorno(req: Request, res: Response) {
    try {
      const telefoneRaw = req.body?.telefoneCliente || req.body?.telefone || '';
      const numeroRaw = req.body?.numeroPedido || req.body?.numero || '';
      const chavePixLimpa = String(req.body?.chavePixEstorno || req.body?.chavePix || '').trim();

      if (!chavePixLimpa) {
        return res.status(400).json({ success: false, error: 'Chave Pix é obrigatória.' });
      }

      const cleanPhone = normalizePhone(telefoneRaw);
      if (cleanPhone.length < 10) {
        return res.status(400).json({ success: false, error: 'Telefone do cliente inválido.' });
      }

      const variants = buildExactPhoneVariants(cleanPhone);
      const client = await prisma.client.findFirst({ where: { telefone: { in: variants } } });
      if (!client) {
        return res.status(404).json({ success: false, error: 'Cliente não encontrado.' });
      }

      const pendentes = await prisma.order.findMany({
        where: { clienteId: client.id, status: 'AGUARDANDO_ESTORNO' },
        orderBy: { canceladoEm: 'desc' },
      });

      if (pendentes.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Não há pedido aguardando devolução para este cliente.',
        });
      }

      let target = pendentes[0];
      const reqNumInt = extractOrderNumberInt(numeroRaw);
      if (numeroRaw) {
        const found = pendentes.find((o) => {
          if (o.numero.toLowerCase() === String(numeroRaw).trim().toLowerCase()) return true;
          return reqNumInt !== null && extractOrderNumberInt(o.numero) === reqNumInt;
        });
        if (found) target = found;
      }

      const nota = `[Chave Pix para devolução informada pelo cliente via WhatsApp em ${formatNowBr()}: ${chavePixLimpa}]`;
      const obsAtualizadas = target.observacoesGerais ? `${target.observacoesGerais}\n${nota}` : nota;

      const atualizado = await prisma.order.update({
        where: { id: target.id },
        data: {
          chavePixEstorno: chavePixLimpa,
          observacoesGerais: obsAtualizadas,
        },
        include: {
          cliente: { include: { enderecos: { orderBy: { lastUsedAt: 'desc' }, take: 5 } } },
          entregador: true,
          itens: { include: { produto: true } },
        },
      });

      sseService.broadcast('ORDER_UPDATED', atualizado);
      emitTrackingUpdate(atualizado.trackingToken);

      return res.json({
        success: true,
        mensagem: `Chave Pix (${chavePixLimpa}) salva no pedido ${atualizado.numero} para devolução de ${formatBRL(
          atualizado.valorDevolucao
        )}.`,
        pedido: {
          id: atualizado.id,
          numero: atualizado.numero,
          valorDevolucao: atualizado.valorDevolucao,
          chavePixEstorno: atualizado.chavePixEstorno,
        },
      });
    } catch (error) {
      console.error('Erro ao registrar chave Pix de estorno via bot:', error);
      return res.status(500).json({ success: false, error: 'Erro interno ao registrar chave Pix.' });
    }
  },
};
