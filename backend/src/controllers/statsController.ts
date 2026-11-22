import { Request, Response } from 'express';
import { prisma } from '../db.js';

export const statsController = {
  async obterResumo(req: Request, res: Response) {
    try {
      const agora = new Date();
      const inicioDoDia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 0, 0, 0);
      const proximas24h = new Date(agora.getTime() + 24 * 60 * 60 * 1000);

      // Todos os pedidos
      const todosPedidos = await prisma.order.findMany({
        include: {
          cliente: true,
          itens: true,
        },
        orderBy: { dataHoraEntrega: 'asc' },
      });

      // KPIs
      const pedidosHoje = todosPedidos.filter(
        (p) => new Date(p.createdAt) >= inicioDoDia && p.status !== 'CANCELADO'
      );

      const pedidosNaoCancelados = todosPedidos.filter((p) => p.status !== 'CANCELADO');

      const faturamentoTotal = pedidosNaoCancelados.reduce((acc, p) => acc + p.total, 0);
      const faturamentoHoje = pedidosHoje.reduce((acc, p) => acc + p.total, 0);

      const pendentesSinal = todosPedidos.filter(
        (p) => p.status === 'NOVO_ORCAMENTO' || p.statusPagamento === 'PENDENTE'
      ).length;

      const emProducao = todosPedidos.filter((p) => p.status === 'EM_PRODUCAO').length;

      const ticketMedio = pedidosNaoCancelados.length > 0
        ? faturamentoTotal / pedidosNaoCancelados.length
        : 0;

      // Status counts
      const contagemStatus = {
        NOVO_ORCAMENTO: todosPedidos.filter((p) => p.status === 'NOVO_ORCAMENTO').length,
        CONFIRMADO: todosPedidos.filter((p) => p.status === 'CONFIRMADO').length,
        EM_PRODUCAO: emProducao,
        PRONTO_ENTREGA: todosPedidos.filter((p) => p.status === 'PRONTO_ENTREGA').length,
        CONCLUIDO: todosPedidos.filter((p) => p.status === 'CONCLUIDO').length,
        CANCELADO: todosPedidos.filter((p) => p.status === 'CANCELADO').length,
      };

      // Origem counts
      const contagemOrigem = {
        WHATSAPP_BOT: todosPedidos.filter((p) => p.origem === 'WHATSAPP_BOT').length,
        MANUAL: todosPedidos.filter((p) => p.origem === 'MANUAL').length,
      };

      // Próximas entregas / retiradas (não concluídas/canceladas)
      const proximasEntregas = todosPedidos
        .filter((p) => p.status !== 'CONCLUIDO' && p.status !== 'CANCELADO')
        .map((p) => {
          const dataEntrega = new Date(p.dataHoraEntrega);
          const isUrgente24h = dataEntrega >= agora && dataEntrega <= proximas24h;
          const isAtrasado = dataEntrega < agora;

          return {
            ...p,
            isUrgente24h,
            isAtrasado,
          };
        })
        .slice(0, 8); // Top 8 próximas

      return res.json({
        kpis: {
          faturamentoTotal,
          faturamentoHoje,
          pedidosHoje: pedidosHoje.length,
          pendentesSinal,
          emProducao,
          ticketMedio,
          totalPedidos: todosPedidos.length,
        },
        contagemStatus,
        contagemOrigem,
        proximasEntregas,
      });
    } catch (error) {
      console.error('Erro ao obter estatísticas:', error);
      return res.status(500).json({ error: 'Erro ao obter estatísticas' });
    }
  },
};
