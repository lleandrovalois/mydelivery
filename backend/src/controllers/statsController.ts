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

  async obterRelatorioAnalitico(req: Request, res: Response) {
    try {
      const round2 = (v: number) => Math.round((Number(v) || 0) * 100) / 100;

      const periodo = typeof req.query.periodo === 'string' ? req.query.periodo : '30d';
      const dataInicioRaw = typeof req.query.dataInicio === 'string' ? req.query.dataInicio.trim() : '';
      const dataFimRaw = typeof req.query.dataFim === 'string' ? req.query.dataFim.trim() : '';
      const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : 'ALL';
      const paymentFilter =
        typeof req.query.statusPagamento === 'string' ? req.query.statusPagamento.trim() : 'ALL';
      const methodFilter =
        typeof req.query.formaPagamento === 'string' ? req.query.formaPagamento.trim() : 'ALL';
      const origemFilter = typeof req.query.origem === 'string' ? req.query.origem.trim() : 'ALL';
      const entregaFilter =
        typeof req.query.tipoEntrega === 'string' ? req.query.tipoEntrega.trim() : 'ALL';
      const searchFilter =
        typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const agora = new Date();
      const spDateParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(agora); // YYYY-MM-DD

      let inicioFiltro: Date | null = null;
      let fimFiltro: Date | null = null;

      if (periodo === 'hoje') {
        inicioFiltro = new Date(`${spDateParts}T00:00:00.000-03:00`);
        fimFiltro = new Date(`${spDateParts}T23:59:59.999-03:00`);
      } else if (periodo === '7d') {
        const d = new Date(`${spDateParts}T00:00:00.000-03:00`);
        d.setDate(d.getDate() - 6);
        inicioFiltro = d;
        fimFiltro = new Date(`${spDateParts}T23:59:59.999-03:00`);
      } else if (periodo === '30d') {
        const d = new Date(`${spDateParts}T00:00:00.000-03:00`);
        d.setDate(d.getDate() - 29);
        inicioFiltro = d;
        fimFiltro = new Date(`${spDateParts}T23:59:59.999-03:00`);
      } else if (periodo === 'mes') {
        const [yr, mo] = spDateParts.split('-');
        inicioFiltro = new Date(`${yr}-${mo}-01T00:00:00.000-03:00`);
        fimFiltro = new Date(`${spDateParts}T23:59:59.999-03:00`);
      } else if (periodo === 'custom') {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dataInicioRaw)) {
          inicioFiltro = new Date(`${dataInicioRaw}T00:00:00.000-03:00`);
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(dataFimRaw)) {
          fimFiltro = new Date(`${dataFimRaw}T23:59:59.999-03:00`);
        }
      }

      const whereClause: any = {};
      if (inicioFiltro || fimFiltro) {
        whereClause.createdAt = {};
        if (inicioFiltro) whereClause.createdAt.gte = inicioFiltro;
        if (fimFiltro) whereClause.createdAt.lte = fimFiltro;
      }
      if (statusFilter && statusFilter !== 'ALL') {
        whereClause.status = statusFilter;
      }
      if (paymentFilter && paymentFilter !== 'ALL') {
        whereClause.statusPagamento = paymentFilter;
      }
      if (methodFilter && methodFilter !== 'ALL') {
        whereClause.formaPagamento = methodFilter;
      }
      if (origemFilter && origemFilter !== 'ALL') {
        whereClause.origem = origemFilter;
      }
      if (entregaFilter && entregaFilter !== 'ALL') {
        whereClause.tipoEntrega = entregaFilter;
      }

      const rawOrders = await prisma.order.findMany({
        where: whereClause,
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
        orderBy: { createdAt: 'desc' },
      });

      const orders = searchFilter
        ? rawOrders.filter((p) => {
            const matchNum = p.numero.toLowerCase().includes(searchFilter);
            const matchCli = p.cliente.nome.toLowerCase().includes(searchFilter);
            const matchTel = p.cliente.telefone.toLowerCase().includes(searchFilter);
            const matchPix = (p.chavePixEstorno || '').toLowerCase().includes(searchFilter);
            const matchMotivo = (p.motivoCancelamento || '').toLowerCase().includes(searchFilter);
            const matchItens = p.itens.some((it) => it.nomeProduto.toLowerCase().includes(searchFilter));
            return matchNum || matchCli || matchTel || matchPix || matchMotivo || matchItens;
          })
        : rawOrders;

      let pedidosValidos = 0;
      let pedidosConcluidos = 0;
      let pedidosCancelados = 0;
      let pedidosAguardandoEstorno = 0;
      let orcamentosAbertos = 0;

      let faturamentoBruto = 0;
      let subtotalProdutos = 0;
      let totalTaxasEntrega = 0;
      let valorOrcamentosAbertos = 0;
      let totalEntradasRecebidas = 0;
      let totalAReceber = 0;
      let totalEstornosPendentes = 0;
      let totalEstornado = 0;

      const methodMap = new Map<
        string,
        {
          forma: string;
          quantidade: number;
          faturamentoBruto: number;
          recebido: number;
          estornado: number;
          estornoPendente: number;
          liquido: number;
        }
      >();

      const statusOrder = [
        'NOVO_ORCAMENTO',
        'CONFIRMADO',
        'EM_PRODUCAO',
        'PRONTO_ENTREGA',
        'CONCLUIDO',
        'AGUARDANDO_ESTORNO',
        'CANCELADO',
      ];
      const statusMap = new Map<string, { status: string; quantidade: number; valorTotal: number; valorDevolucao: number }>();
      for (const st of statusOrder) {
        statusMap.set(st, { status: st, quantidade: 0, valorTotal: 0, valorDevolucao: 0 });
      }

      const origemMap = new Map<
        string,
        { origem: string; quantidade: number; pedidosValidos: number; faturamentoBruto: number; recebido: number }
      >([
        ['WHATSAPP_BOT', { origem: 'WHATSAPP_BOT', quantidade: 0, pedidosValidos: 0, faturamentoBruto: 0, recebido: 0 }],
        ['MANUAL', { origem: 'MANUAL', quantidade: 0, pedidosValidos: 0, faturamentoBruto: 0, recebido: 0 }],
      ]);

      const entregaMap = new Map<
        string,
        { tipoEntrega: string; quantidade: number; faturamentoBruto: number; totalTaxas: number }
      >([
        ['ENTREGA', { tipoEntrega: 'ENTREGA', quantidade: 0, faturamentoBruto: 0, totalTaxas: 0 }],
        ['RETIRADA', { tipoEntrega: 'RETIRADA', quantidade: 0, faturamentoBruto: 0, totalTaxas: 0 }],
      ]);

      const dailyMap = new Map<
        string,
        {
          data: string;
          label: string;
          totalPedidos: number;
          pedidosValidos: number;
          cancelados: number;
          faturamentoBruto: number;
          recebido: number;
          estornado: number;
          estornoPendente: number;
          liquido: number;
        }
      >();

      const productMap = new Map<
        string,
        { nomeProduto: string; unidade: string; quantidadeTotal: number; pedidosCount: number; faturamento: number }
      >();

      const clientMap = new Map<
        string,
        { clienteId: string; nome: string; telefone: string; pedidosValidos: number; faturamentoTotal: number }
      >();

      const transacoes = orders.map((p) => {
        const isCancelado = p.status === 'CANCELADO';
        const isAguardandoEstorno = p.status === 'AGUARDANDO_ESTORNO';
        const isCanceladoOuEstorno = isCancelado || isAguardandoEstorno;
        const isOrcamentoAberto = p.status === 'NOVO_ORCAMENTO' && p.statusPagamento === 'PENDENTE';
        const isValido = !isCanceladoOuEstorno && !isOrcamentoAberto;

        let valorRecebido = 0;
        if (p.statusPagamento === 'PAGO_INTEGRAL') {
          valorRecebido = round2(p.total);
        } else if (p.statusPagamento === 'SINAL_PAGO') {
          valorRecebido = round2(p.valorSinal);
        } else if (p.statusPagamento === 'ESTORNO_PENDENTE' || p.statusPagamento === 'ESTORNADO') {
          valorRecebido = round2(p.valorDevolucao || 0);
        }

        let valorAReceber = 0;
        if (isValido) {
          if (p.statusPagamento === 'SINAL_PAGO') {
            valorAReceber = round2(Math.max(0, p.total - p.valorSinal));
          } else if (p.statusPagamento === 'PENDENTE') {
            valorAReceber = round2(p.total);
          }
        }

        const valorEstornoPendente = isAguardandoEstorno ? round2(p.valorDevolucao || 0) : 0;
        const valorEstornado = p.statusPagamento === 'ESTORNADO' ? round2(p.valorDevolucao || 0) : 0;
        const valorLiquidoCaixa = round2(valorRecebido - valorEstornado);

        if (isValido) {
          pedidosValidos += 1;
          faturamentoBruto += p.total;
          subtotalProdutos += p.subtotal;
          totalTaxasEntrega += p.taxaEntrega;
        }
        if (p.status === 'CONCLUIDO') pedidosConcluidos += 1;
        if (isCancelado) pedidosCancelados += 1;
        if (isAguardandoEstorno) pedidosAguardandoEstorno += 1;
        if (isOrcamentoAberto) {
          orcamentosAbertos += 1;
          valorOrcamentosAbertos += p.total;
        }

        totalEntradasRecebidas += valorRecebido;
        totalAReceber += valorAReceber;
        totalEstornosPendentes += valorEstornoPendente;
        totalEstornado += valorEstornado;

        // Forma de pagamento
        const formaKey = p.formaPagamento || 'OUTRO';
        if (!methodMap.has(formaKey)) {
          methodMap.set(formaKey, {
            forma: formaKey,
            quantidade: 0,
            faturamentoBruto: 0,
            recebido: 0,
            estornado: 0,
            estornoPendente: 0,
            liquido: 0,
          });
        }
        const mEntry = methodMap.get(formaKey)!;
        mEntry.quantidade += 1;
        if (isValido) mEntry.faturamentoBruto += p.total;
        mEntry.recebido += valorRecebido;
        mEntry.estornado += valorEstornado;
        mEntry.estornoPendente += valorEstornoPendente;
        mEntry.liquido += valorLiquidoCaixa;

        // Status
        if (!statusMap.has(p.status)) {
          statusMap.set(p.status, { status: p.status, quantidade: 0, valorTotal: 0, valorDevolucao: 0 });
        }
        const stEntry = statusMap.get(p.status)!;
        stEntry.quantidade += 1;
        stEntry.valorTotal += p.total;
        stEntry.valorDevolucao += p.valorDevolucao || 0;

        // Origem
        const origKey = p.origem === 'MANUAL' ? 'MANUAL' : 'WHATSAPP_BOT';
        const oEntry = origemMap.get(origKey)!;
        oEntry.quantidade += 1;
        if (isValido) {
          oEntry.pedidosValidos += 1;
          oEntry.faturamentoBruto += p.total;
        }
        oEntry.recebido += valorRecebido;

        // Tipo de Entrega (apenas válidos para faturamento/taxas, contando volume total)
        const entKey = p.tipoEntrega === 'RETIRADA' ? 'RETIRADA' : 'ENTREGA';
        const eEntry = entregaMap.get(entKey)!;
        eEntry.quantidade += 1;
        if (isValido) {
          eEntry.faturamentoBruto += p.total;
          eEntry.totalTaxas += p.taxaEntrega;
        }

        // Evolução diária (data no fuso America/Sao_Paulo)
        const dayKey = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/Sao_Paulo',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(p.createdAt));
        const [, mm, dd] = dayKey.split('-');
        if (!dailyMap.has(dayKey)) {
          dailyMap.set(dayKey, {
            data: dayKey,
            label: `${dd}/${mm}`,
            totalPedidos: 0,
            pedidosValidos: 0,
            cancelados: 0,
            faturamentoBruto: 0,
            recebido: 0,
            estornado: 0,
            estornoPendente: 0,
            liquido: 0,
          });
        }
        const dEntry = dailyMap.get(dayKey)!;
        dEntry.totalPedidos += 1;
        if (isValido) {
          dEntry.pedidosValidos += 1;
          dEntry.faturamentoBruto += p.total;
        }
        if (isCanceladoOuEstorno) dEntry.cancelados += 1;
        dEntry.recebido += valorRecebido;
        dEntry.estornado += valorEstornado;
        dEntry.estornoPendente += valorEstornoPendente;
        dEntry.liquido += valorLiquidoCaixa;

        // Ranking de produtos e clientes (apenas pedidos válidos)
        if (isValido) {
          const seenInOrder = new Set<string>();
          for (const it of p.itens) {
            const pKey = `${it.nomeProduto}___${it.unidade}`;
            if (!productMap.has(pKey)) {
              productMap.set(pKey, {
                nomeProduto: it.nomeProduto,
                unidade: it.unidade,
                quantidadeTotal: 0,
                pedidosCount: 0,
                faturamento: 0,
              });
            }
            const prod = productMap.get(pKey)!;
            prod.quantidadeTotal += it.quantidade;
            prod.faturamento += it.subtotal;
            if (!seenInOrder.has(pKey)) {
              prod.pedidosCount += 1;
              seenInOrder.add(pKey);
            }
          }

          if (!clientMap.has(p.clienteId)) {
            clientMap.set(p.clienteId, {
              clienteId: p.clienteId,
              nome: p.cliente.nome,
              telefone: p.cliente.telefone,
              pedidosValidos: 0,
              faturamentoTotal: 0,
            });
          }
          const cli = clientMap.get(p.clienteId)!;
          cli.pedidosValidos += 1;
          cli.faturamentoTotal += p.total;
        }

        return {
          ...p,
          financeiro: {
            isValido,
            valorBruto: round2(p.total),
            valorRecebido,
            valorAReceber,
            valorEstornoPendente,
            valorEstornado,
            valorLiquidoCaixa,
          },
        };
      });

      faturamentoBruto = round2(faturamentoBruto);
      subtotalProdutos = round2(subtotalProdutos);
      totalTaxasEntrega = round2(totalTaxasEntrega);
      valorOrcamentosAbertos = round2(valorOrcamentosAbertos);
      totalEntradasRecebidas = round2(totalEntradasRecebidas);
      totalAReceber = round2(totalAReceber);
      totalEstornosPendentes = round2(totalEstornosPendentes);
      totalEstornado = round2(totalEstornado);

      const receitaLiquidaCaixa = round2(totalEntradasRecebidas - totalEstornado);
      const receitaLiquidaDisponivel = round2(
        totalEntradasRecebidas - totalEstornado - totalEstornosPendentes
      );
      const ticketMedio = pedidosValidos > 0 ? round2(faturamentoBruto / pedidosValidos) : 0;
      const taxaCancelamento =
        orders.length > 0
          ? round2(((pedidosCancelados + pedidosAguardandoEstorno) / orders.length) * 100)
          : 0;

      const porFormaPagamento = Array.from(methodMap.values())
        .map((m) => ({
          ...m,
          faturamentoBruto: round2(m.faturamentoBruto),
          recebido: round2(m.recebido),
          estornado: round2(m.estornado),
          estornoPendente: round2(m.estornoPendente),
          liquido: round2(m.liquido),
          percentual:
            totalEntradasRecebidas > 0 ? round2((m.recebido / totalEntradasRecebidas) * 100) : 0,
        }))
        .sort((a, b) => b.recebido - a.recebido);

      const porStatus = Array.from(statusMap.values()).map((s) => ({
        ...s,
        valorTotal: round2(s.valorTotal),
        valorDevolucao: round2(s.valorDevolucao),
      }));

      const porOrigem = Array.from(origemMap.values()).map((o) => ({
        ...o,
        faturamentoBruto: round2(o.faturamentoBruto),
        recebido: round2(o.recebido),
        percentual: orders.length > 0 ? round2((o.quantidade / orders.length) * 100) : 0,
      }));

      const porTipoEntrega = Array.from(entregaMap.values()).map((e) => ({
        ...e,
        faturamentoBruto: round2(e.faturamentoBruto),
        totalTaxas: round2(e.totalTaxas),
      }));

      const evolucaoDiaria = Array.from(dailyMap.values())
        .sort((a, b) => a.data.localeCompare(b.data))
        .map((d) => ({
          ...d,
          faturamentoBruto: round2(d.faturamentoBruto),
          recebido: round2(d.recebido),
          estornado: round2(d.estornado),
          estornoPendente: round2(d.estornoPendente),
          liquido: round2(d.liquido),
        }));

      const rankingProdutos = Array.from(productMap.values())
        .sort((a, b) => b.faturamento - a.faturamento)
        .slice(0, 15)
        .map((prod) => ({
          ...prod,
          faturamento: round2(prod.faturamento),
          percentual:
            subtotalProdutos > 0 ? round2((prod.faturamento / subtotalProdutos) * 100) : 0,
        }));

      const rankingClientes = Array.from(clientMap.values())
        .sort((a, b) => b.faturamentoTotal - a.faturamentoTotal)
        .slice(0, 10)
        .map((c) => ({
          ...c,
          faturamentoTotal: round2(c.faturamentoTotal),
          ticketMedio: c.pedidosValidos > 0 ? round2(c.faturamentoTotal / c.pedidosValidos) : 0,
        }));

      return res.json({
        geradoEm: agora.toISOString(),
        filtros: {
          periodo,
          dataInicio: inicioFiltro ? inicioFiltro.toISOString() : null,
          dataFim: fimFiltro ? fimFiltro.toISOString() : null,
          status: statusFilter,
          statusPagamento: paymentFilter,
          formaPagamento: methodFilter,
          origem: origemFilter,
          tipoEntrega: entregaFilter,
          search: searchFilter,
        },
        resumo: {
          totalTransacoes: orders.length,
          pedidosValidos,
          pedidosConcluidos,
          pedidosCancelados,
          pedidosAguardandoEstorno,
          orcamentosAbertos,
          faturamentoBruto,
          subtotalProdutos,
          totalTaxasEntrega,
          valorOrcamentosAbertos,
          totalEntradasRecebidas,
          totalAReceber,
          totalEstornosPendentes,
          totalEstornado,
          receitaLiquidaCaixa,
          receitaLiquidaDisponivel,
          ticketMedio,
          taxaCancelamento,
        },
        porFormaPagamento,
        porStatus,
        porOrigem,
        porTipoEntrega,
        evolucaoDiaria,
        rankingProdutos,
        rankingClientes,
        transacoes,
      });
    } catch (error) {
      console.error('Erro ao gerar relatório analítico:', error);
      return res.status(500).json({ error: 'Erro ao gerar relatório analítico' });
    }
  },
};
