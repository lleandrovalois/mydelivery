import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { sseService } from '../services/sseService.js';
import { evolutionService } from '../services/evolutionService.js';

export const ordersController = {
  /**
   * GET /api/pedidos
   */
  async listar(req: Request, res: Response) {
    try {
      const { status, origem, search } = req.query;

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

      const pedidos = await prisma.order.findMany({
        where: whereClause,
        orderBy: { dataHoraEntrega: 'asc' },
        include: {
          cliente: true,
          itens: {
            include: {
              produto: true,
            },
          },
        },
      });

      return res.json(pedidos);
    } catch (error) {
      console.error('Erro ao listar pedidos:', error);
      return res.status(500).json({ error: 'Erro ao listar pedidos' });
    }
  },

  /**
   * GET /api/pedidos/:id
   */
  async obterPorId(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const pedido = await prisma.order.findUnique({
        where: { id },
        include: {
          cliente: true,
          itens: {
            include: {
              produto: true,
            },
          },
        },
      });

      if (!pedido) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }

      return res.json(pedido);
    } catch (error) {
      console.error('Erro ao obter pedido:', error);
      return res.status(500).json({ error: 'Erro ao obter pedido' });
    }
  },

  /**
   * POST /api/pedidos (Criação Manual pelo Painel)
   */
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

      const cleanPhone = cliente.telefone.replace(/\D/g, '');

      // Upsert cliente
      let clientRecord = await prisma.client.findFirst({
        where: {
          OR: [
            { telefone: cleanPhone },
            { telefone: cleanPhone.startsWith('55') ? cleanPhone.slice(2) : cleanPhone },
          ],
        },
      });

      if (clientRecord) {
        clientRecord = await prisma.client.update({
          where: { id: clientRecord.id },
          data: {
            nome: cliente.nome,
            endereco: cliente.endereco || clientRecord.endereco,
          },
        });
      } else {
        clientRecord = await prisma.client.create({
          data: {
            nome: cliente.nome,
            telefone: cleanPhone,
            endereco: cliente.endereco || null,
          },
        });
      }

      // Montar itens e totais
      let subtotalCalculado = 0;
      const orderItemsData: any[] = [];

      for (const item of itens) {
        const qtd = Number(item.quantidade) || 1;
        const precoUnit = Number(item.precoUnitario) || 0;
        const itemSubtotal = qtd * precoUnit;
        subtotalCalculado += itemSubtotal;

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

      const taxa = Number(taxaEntrega) || 0;
      const totalCalculado = subtotalCalculado + taxa;
      const valorSinal = Math.round((totalCalculado * 0.5) * 100) / 100;

      const totalExistentes = await prisma.order.count();
      const numero = `#${String(totalExistentes + 1).padStart(3, '0')}`;

      const novoPedido = await prisma.order.create({
        data: {
          numero,
          clienteId: clientRecord.id,
          status: 'CONFIRMADO', // Pedido manual criado no balcão já entra como confirmado
          origem: 'MANUAL',
          tipoEntrega,
          dataHoraEntrega: new Date(dataHoraEntrega || Date.now()),
          taxaEntrega: taxa,
          subtotal: subtotalCalculado,
          total: totalCalculado,
          formaPagamento,
          statusPagamento,
          valorSinal,
          observacoesGerais,
          itens: {
            create: orderItemsData,
          },
        },
        include: {
          cliente: true,
          itens: {
            include: {
              produto: true,
            },
          },
        },
      });

      sseService.broadcast('NEW_ORDER', novoPedido);

      return res.status(201).json(novoPedido);
    } catch (error) {
      console.error('Erro ao criar pedido manual:', error);
      return res.status(500).json({ error: 'Erro ao criar pedido' });
    }
  },

  /**
   * PATCH /api/pedidos/:id/status
   */
  async atualizarStatus(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const pedidoValido = await prisma.order.findUnique({ where: { id } });
      if (!pedidoValido) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }

      const pedidoAtualizado = await prisma.order.update({
        where: { id },
        data: { status },
        include: {
          cliente: true,
          itens: {
            include: {
              produto: true,
            },
          },
        },
      });

      // Dispara SSE para sincronização da tela
      sseService.broadcast('ORDER_UPDATED', pedidoAtualizado);

      // Dispara notificação WhatsApp em background se habilitado
      evolutionService.notifyOrderStatus(id, status).catch((err) =>
        console.error('Erro ao disparar evolução webhook:', err)
      );

      return res.json(pedidoAtualizado);
    } catch (error) {
      console.error('Erro ao atualizar status:', error);
      return res.status(500).json({ error: 'Erro ao atualizar status' });
    }
  },

  /**
   * PATCH /api/pedidos/:id/pagamento
   */
  async atualizarPagamento(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { statusPagamento, formaPagamento } = req.body;

      const data: any = {};
      if (statusPagamento) data.statusPagamento = statusPagamento;
      if (formaPagamento) data.formaPagamento = formaPagamento;

      const pedidoAtualizado = await prisma.order.update({
        where: { id },
        data,
        include: {
          cliente: true,
          itens: {
            include: {
              produto: true,
            },
          },
        },
      });

      sseService.broadcast('ORDER_UPDATED', pedidoAtualizado);

      return res.json(pedidoAtualizado);
    } catch (error) {
      console.error('Erro ao atualizar pagamento:', error);
      return res.status(500).json({ error: 'Erro ao atualizar pagamento' });
    }
  },

  /**
   * DELETE /api/pedidos/:id
   */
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

  /**
   * GET /api/pedidos/cozinha/consolidado
   * Consolida todos os itens dos pedidos em CONFIRMADO e EM_PRODUCAO por data
   */
  async listaProducao(req: Request, res: Response) {
    try {
      const { periodo = 'hoje' } = req.query;

      const agora = new Date();
      let inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 0, 0, 0);
      let fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59);

      if (periodo === 'amanha') {
        inicio.setDate(inicio.getDate() + 1);
        fim.setDate(fim.getDate() + 1);
      } else if (periodo === 'proximos_7_dias') {
        fim.setDate(fim.getDate() + 7);
      } else if (periodo === 'todos') {
        inicio = new Date(2020, 0, 1);
        fim = new Date(2030, 11, 31);
      }

      // Buscar pedidos ativos para produção
      const pedidos = await prisma.order.findMany({
        where: {
          status: {
            in: ['CONFIRMADO', 'EM_PRODUCAO', 'NOVO_ORCAMENTO'],
          },
          dataHoraEntrega: {
            gte: inicio,
            lte: fim,
          },
        },
        include: {
          cliente: true,
          itens: true,
        },
        orderBy: { dataHoraEntrega: 'asc' },
      });

      // Consolidação de itens por nome/unidade
      const consolidadoMap: Record<
        string,
        {
          nomeProduto: string;
          unidade: string;
          quantidadeTotal: number;
          pedidosRef: {
            pedidoNumero: string;
            clienteNome: string;
            quantidade: number;
            dataHoraEntrega: string;
            observacao?: string | null;
          }[];
        }
      > = {};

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

      const itensConsolidados = Object.values(consolidadoMap).sort((a, b) =>
        b.quantidadeTotal - a.quantidadeTotal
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
