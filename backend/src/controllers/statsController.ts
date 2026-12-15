import { Request, Response } from 'express';
import { prisma } from '../db.js';

export const statsController = {
  async obterResumo(req: Request, res: Response) {
    try {
      const agora = new Date();
      const inicioDoDia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 0, 0, 0);
      const proximas24h = new Date(agora.getTime() + 24 * 60 * 60 * 1000);

      const periodo = typeof req.query.periodo === 'string' ? req.query.periodo : 'todos';
      const wherePeriodo: any = {};
      if (periodo === 'hoje') {
        wherePeriodo.createdAt = { gte: inicioDoDia };
      } else if (periodo === '7d') {
        wherePeriodo.createdAt = { gte: new Date(agora.getTime() - 7 * 24 * 60 * 60 * 1000) };
      } else if (periodo === '30d') {
        wherePeriodo.createdAt = { gte: new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000) };
      }

      const todosPedidos = await prisma.order.findMany({
        where: wherePeriodo,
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
          itens: true,
        },
        orderBy: { dataHoraEntrega: 'asc' },
      });

      // Pedidos válidos para faturamento: exclui CANCELADO, AGUARDANDO_ESTORNO e NOVO_ORCAMENTO sem pagamento
      const pedidosConfirmadosOuPagos = todosPedidos.filter(
        (p) =>
          p.status !== 'CANCELADO' &&
          p.status !== 'AGUARDANDO_ESTORNO' &&
          (p.status !== 'NOVO_ORCAMENTO' || p.statusPagamento !== 'PENDENTE')
      );

      const orcamentosAbertos = todosPedidos.filter(
        (p) => p.status === 'NOVO_ORCAMENTO' && p.statusPagamento === 'PENDENTE'
      );

      const pedidosHoje = pedidosConfirmadosOuPagos.filter((p) => new Date(p.createdAt) >= inicioDoDia);

      const faturamentoTotal = Math.round(
        pedidosConfirmadosOuPagos.reduce((acc, p) => acc + p.total, 0) * 100
      ) / 100;
      const faturamentoHoje = Math.round(
        pedidosHoje.reduce((acc, p) => acc + p.total, 0) * 100
      ) / 100;
      const valorOrcamentosPendentes = Math.round(
        orcamentosAbertos.reduce((acc, p) => acc + p.total, 0) * 100
      ) / 100;

      // Fluxo de caixa real: recebido vs a receber (dos pedidos confirmados)
      let valorRecebido = 0;
      let valorAReceber = 0;
      for (const p of pedidosConfirmadosOuPagos) {
        if (p.statusPagamento === 'PAGO_INTEGRAL') {
          valorRecebido += p.total;
        } else if (p.statusPagamento === 'SINAL_PAGO') {
          valorRecebido += p.valorSinal;
          valorAReceber += Math.max(0, p.total - p.valorSinal);
        } else {
          valorAReceber += p.total;
        }
      }
      valorRecebido = Math.round(valorRecebido * 100) / 100;
      valorAReceber = Math.round(valorAReceber * 100) / 100;

      const pendentesSinal = todosPedidos.filter(
        (p) =>
          p.status !== 'CANCELADO' &&
          p.status !== 'AGUARDANDO_ESTORNO' &&
          (p.status === 'NOVO_ORCAMENTO' || p.statusPagamento === 'PENDENTE')
      ).length;

      const emProducao = todosPedidos.filter((p) => p.status === 'EM_PRODUCAO').length;
      const pedidosAguardandoEstorno = todosPedidos.filter((p) => p.status === 'AGUARDANDO_ESTORNO');
      const aguardandoEstorno = pedidosAguardandoEstorno.length;
      const valorAguardandoEstorno = Math.round(
        pedidosAguardandoEstorno.reduce((acc, p) => acc + (p.valorDevolucao || 0), 0) * 100
      ) / 100;
      const totalEstornado = Math.round(
        todosPedidos
          .filter((p) => p.statusPagamento === 'ESTORNADO')
          .reduce((acc, p) => acc + (p.valorDevolucao || 0), 0) * 100
      ) / 100;

      const ticketMedio =
        pedidosConfirmadosOuPagos.length > 0
          ? Math.round((faturamentoTotal / pedidosConfirmadosOuPagos.length) * 100) / 100
          : 0;

      const contagemStatus = {
        NOVO_ORCAMENTO: todosPedidos.filter((p) => p.status === 'NOVO_ORCAMENTO').length,
        CONFIRMADO: todosPedidos.filter((p) => p.status === 'CONFIRMADO').length,
        EM_PRODUCAO: emProducao,
        PRONTO_ENTREGA: todosPedidos.filter((p) => p.status === 'PRONTO_ENTREGA').length,
        CONCLUIDO: todosPedidos.filter((p) => p.status === 'CONCLUIDO').length,
        AGUARDANDO_ESTORNO: aguardandoEstorno,
        CANCELADO: todosPedidos.filter((p) => p.status === 'CANCELADO').length,
      };

      const contagemOrigem = {
        WHATSAPP_BOT: todosPedidos.filter((p) => p.origem === 'WHATSAPP_BOT').length,
        MANUAL: todosPedidos.filter((p) => p.origem === 'MANUAL').length,
      };

      const proximasEntregas = todosPedidos
        .filter((p) => p.status !== 'CONCLUIDO' && p.status !== 'CANCELADO' && p.status !== 'AGUARDANDO_ESTORNO')
        .map((p) => {
          const dataEntrega = new Date(p.dataHoraEntrega);
          return {
            ...p,
            isUrgente24h: dataEntrega >= agora && dataEntrega <= proximas24h,
            isAtrasado: dataEntrega < agora,
          };
        })
        .slice(0, 8);

      return res.json({
        kpis: {
          faturamentoTotal,
          faturamentoHoje,
          valorRecebido,
          valorAReceber,
          valorOrcamentosPendentes,
          pedidosHoje: pedidosHoje.length,
          pendentesSinal,
          emProducao,
          aguardandoEstorno,
          valorAguardandoEstorno,
          totalEstornado,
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
