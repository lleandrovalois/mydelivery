import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  Search,
  DollarSign,
  ArrowDownLeft,
  RotateCcw,
  Wallet,
  Clock,
  Receipt,
  CreditCard,
  Bot,
  UserCheck,
  Truck,
  Store,
  Award,
  Users,
  Calendar,
  RefreshCw,
  Filter,
  X,
  Eye,
  KeyRound,
} from 'lucide-react';
import { AnalyticalReportData, AnalyticalTransaction, Order } from '../types/index.ts';
import { api, formatCurrency, formatDateTime, formatPhone } from '../services/api.ts';

interface AnalyticalReportProps {
  nomeLoja: string;
  percentualSinal: number;
  refreshTrigger: number;
  onSelectOrder: (order: Order) => void;
}

const STATUS_META: Record<string, { label: string; badge: string }> = {
  NOVO_ORCAMENTO: { label: 'Novo / Orçamento', badge: 'bg-amber-100 text-amber-800' },
  CONFIRMADO: { label: 'Confirmado', badge: 'bg-blue-100 text-blue-800' },
  EM_PRODUCAO: { label: 'Em Produção', badge: 'bg-orange-100 text-orange-800' },
  PRONTO_ENTREGA: { label: 'Pronto / Saiu', badge: 'bg-purple-100 text-purple-800' },
  CONCLUIDO: { label: 'Concluído', badge: 'bg-emerald-100 text-emerald-800' },
  AGUARDANDO_ESTORNO: { label: 'Aguardando Devolução', badge: 'bg-orange-200 text-orange-950 font-extrabold' },
  CANCELADO: { label: 'Cancelado', badge: 'bg-rose-100 text-rose-800' },
};

const PAYMENT_META: Record<string, { label: string; badge: string }> = {
  PENDENTE: { label: 'Pendente', badge: 'bg-amber-100 text-amber-800' },
  SINAL_PAGO: { label: 'Sinal Pago', badge: 'bg-blue-100 text-blue-800' },
  PAGO_INTEGRAL: { label: '100% Quitado', badge: 'bg-emerald-100 text-emerald-800' },
  ESTORNO_PENDENTE: { label: 'Estorno Pendente', badge: 'bg-orange-100 text-orange-900' },
  ESTORNADO: { label: 'Estornado', badge: 'bg-teal-100 text-teal-800' },
};

const FORMA_LABELS: Record<string, string> = {
  PIX: 'PIX',
  CARTAO: 'Cartão',
  DINHEIRO: 'Dinheiro',
};

function todayYmd(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAgoYmd(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (s.includes(';') || s.includes('"') || s.includes(',')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function fmtNumCsv(n: number | undefined | null): string {
  return (Number(n) || 0).toFixed(2).replace('.', ',');
}

export const AnalyticalReport: React.FC<AnalyticalReportProps> = ({
  nomeLoja,
  percentualSinal,
  refreshTrigger,
  onSelectOrder,
}) => {
  const [periodo, setPeriodo] = useState<string>('30d');
  const [dataInicio, setDataInicio] = useState<string>(daysAgoYmd(29));
  const [dataFim, setDataFim] = useState<string>(todayYmd());
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [origemFilter, setOrigemFilter] = useState<string>('ALL');
  const [entregaFilter, setEntregaFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  const [report, setReport] = useState<AnalyticalReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getAnalyticalReport({
        periodo,
        dataInicio: periodo === 'custom' ? dataInicio : undefined,
        dataFim: periodo === 'custom' ? dataFim : undefined,
        status: statusFilter,
        statusPagamento: paymentFilter,
        formaPagamento: methodFilter,
        origem: origemFilter,
        tipoEntrega: entregaFilter,
        search: debouncedSearch || undefined,
      });
      setReport(data);
    } catch (err: any) {
      setError(err?.message || 'Erro ao carregar relatório analítico');
    } finally {
      setLoading(false);
    }
  }, [
    periodo,
    dataInicio,
    dataFim,
    statusFilter,
    paymentFilter,
    methodFilter,
    origemFilter,
    entregaFilter,
    debouncedSearch,
  ]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport, refreshTrigger]);

  const hasActiveFilters =
    statusFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    methodFilter !== 'ALL' ||
    origemFilter !== 'ALL' ||
    entregaFilter !== 'ALL' ||
    searchTerm.trim().length > 0;

  const clearFilters = () => {
    setStatusFilter('ALL');
    setPaymentFilter('ALL');
    setMethodFilter('ALL');
    setOrigemFilter('ALL');
    setEntregaFilter('ALL');
    setSearchTerm('');
  };

  const handleExportCsv = () => {
    if (!report) return;
    const headers = [
      'Data/Hora Criação',
      'Nº Pedido',
      'Cliente',
      'Telefone',
      'Origem',
      'Tipo Entrega',
      'Data Entrega',
      'Status Pedido',
      'Forma Pagamento',
      'Status Pagamento',
      'Itens',
      'Subtotal (R$)',
      'Taxa Entrega (R$)',
      'Valor Bruto (R$)',
      'Recebido (R$)',
      'A Receber (R$)',
      'Estorno Pendente (R$)',
      'Valor Estornado (R$)',
      'Líquido em Caixa (R$)',
      'Chave Pix Estorno',
      'Motivo Cancelamento',
      'Data Estorno',
      'Obs Estorno',
    ];

    const rows = report.transacoes.map((tx: AnalyticalTransaction) => [
      formatDateTime(tx.createdAt),
      tx.numero,
      tx.cliente.nome,
      tx.cliente.telefone,
      tx.origem === 'WHATSAPP_BOT' ? 'Bot WhatsApp' : 'Manual',
      tx.tipoEntrega === 'ENTREGA' ? 'Entrega' : 'Retirada',
      formatDateTime(tx.dataHoraEntrega),
      STATUS_META[tx.status]?.label || tx.status,
      FORMA_LABELS[tx.formaPagamento] || tx.formaPagamento,
      PAYMENT_META[tx.statusPagamento]?.label || tx.statusPagamento,
      tx.itens.map((it) => `${it.quantidade}x ${it.nomeProduto}`).join(' | '),
      fmtNumCsv(tx.subtotal),
      fmtNumCsv(tx.taxaEntrega),
      fmtNumCsv(tx.financeiro.valorBruto),
      fmtNumCsv(tx.financeiro.valorRecebido),
      fmtNumCsv(tx.financeiro.valorAReceber),
      fmtNumCsv(tx.financeiro.valorEstornoPendente),
      fmtNumCsv(tx.financeiro.valorEstornado),
      fmtNumCsv(tx.financeiro.valorLiquidoCaixa),
      tx.chavePixEstorno || '',
      tx.motivoCancelamento || '',
      tx.estornadoEm ? formatDateTime(tx.estornadoEm) : '',
      tx.estornoObs || '',
    ]);

    const totalsRow = [
      'TOTAL GERAL',
      `${report.resumo.totalTransacoes} transação(ões)`,
      '',
      '',
      '',
      '',
      '',
      `${report.resumo.pedidosValidos} válido(s)`,
      '',
      '',
      '',
      fmtNumCsv(report.resumo.subtotalProdutos),
      fmtNumCsv(report.resumo.totalTaxasEntrega),
      fmtNumCsv(report.resumo.faturamentoBruto),
      fmtNumCsv(report.resumo.totalEntradasRecebidas),
      fmtNumCsv(report.resumo.totalAReceber),
      fmtNumCsv(report.resumo.totalEstornosPendentes),
      fmtNumCsv(report.resumo.totalEstornado),
      fmtNumCsv(report.resumo.receitaLiquidaCaixa),
      '',
      '',
      '',
      '',
    ];

    const csvContent =
      '\uFEFF' +
      [headers, ...rows, totalsRow].map((r) => r.map(escapeCsvCell).join(';')).join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-analitico-${todayYmd()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const periodos = [
    { id: 'hoje', label: 'Hoje' },
    { id: '7d', label: '7 dias' },
    { id: '30d', label: '30 dias' },
    { id: 'mes', label: 'Este mês' },
    { id: 'todos', label: 'Tudo' },
    { id: 'custom', label: 'Personalizado' },
  ];

  const maxDailyGross =
    report && report.evolucaoDiaria.length > 0
      ? Math.max(...report.evolucaoDiaria.map((d) => Math.max(d.faturamentoBruto, d.recebido, d.estornado)), 1)
      : 1;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Cabeçalho Executivo */}
      <div className="rounded-3xl bg-gradient-to-r from-chocolate-800 via-chocolate-700 to-caramel-800 text-white p-6 sm:p-7 shadow-lg shadow-chocolate-900/10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-caramel-500/30 text-caramel-200 border border-caramel-400/30 mb-2">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Auditoria Financeira & Transações</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Relatório Analítico — {nomeLoja}
            </h1>
            <p className="text-xs sm:text-sm text-stone-200 mt-1">
              Extrato completo de tudo o que foi transacionado: vendas, entradas recebidas, saldos a receber, devoluções/estornos e performance por canal e produto.
            </p>
            {report && (
              <p className="text-[11px] text-caramel-200 mt-1.5">
                Gerado em {formatDateTime(report.geradoEm)} • {report.resumo.totalTransacoes} transação(ões) analisada(s)
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={fetchReport}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!report || report.transacoes.length === 0}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV (Excel)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!report}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white text-chocolate-900 hover:bg-stone-100 disabled:opacity-50 text-xs font-extrabold shadow-sm transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / PDF</span>
            </button>
          </div>
        </div>

        {/* Seletor de Período */}
        <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-1 bg-white/10 p-1 rounded-xl">
            {periodos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodo(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  periodo === p.id ? 'bg-white text-chocolate-900 shadow-sm' : 'text-stone-200 hover:bg-white/10'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {periodo === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Calendar className="w-4 h-4 text-caramel-200" />
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white text-stone-900 font-semibold border border-white/30"
              />
              <span className="text-stone-200 font-semibold">até</span>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white text-stone-900 font-semibold border border-white/30"
              />
            </div>
          )}
        </div>
      </div>

      {/* Barra de Filtros Analíticos */}
      <div className="bg-white rounded-2xl p-4 border border-warmborder shadow-sm space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center space-x-1.5">
            <Filter className="w-3.5 h-3.5 text-caramel-600" />
            <span>Filtros de Transações</span>
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center space-x-1 text-xs font-bold text-rose-600 hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar filtros</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-stone-400" />
            <input
              type="text"
              placeholder="Buscar #pedido, cliente, produto, chave Pix..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-caramel-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs font-medium border border-stone-200 bg-stone-50 text-stone-700"
          >
            <option value="ALL">Todos os Status</option>
            <option value="NOVO_ORCAMENTO">Novo / Orçamento</option>
            <option value="CONFIRMADO">Confirmado</option>
            <option value="EM_PRODUCAO">Em Produção</option>
            <option value="PRONTO_ENTREGA">Pronto / Saiu</option>
            <option value="CONCLUIDO">Concluído</option>
            <option value="AGUARDANDO_ESTORNO">Aguardando Devolução</option>
            <option value="CANCELADO">Cancelado</option>
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs font-medium border border-stone-200 bg-stone-50 text-stone-700"
          >
            <option value="ALL">Todos Pagamentos</option>
            <option value="PENDENTE">Pendente</option>
            <option value="SINAL_PAGO">Sinal {percentualSinal}% Pago</option>
            <option value="PAGO_INTEGRAL">100% Quitado</option>
            <option value="ESTORNO_PENDENTE">Estorno Pendente</option>
            <option value="ESTORNADO">Estornado</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs font-medium border border-stone-200 bg-stone-50 text-stone-700"
          >
            <option value="ALL">Todas as Formas</option>
            <option value="PIX">PIX</option>
            <option value="CARTAO">Cartão</option>
            <option value="DINHEIRO">Dinheiro</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={origemFilter}
              onChange={(e) => setOrigemFilter(e.target.value)}
              className="px-2 py-2 rounded-xl text-xs font-medium border border-stone-200 bg-stone-50 text-stone-700"
            >
              <option value="ALL">Canal: Todos</option>
              <option value="WHATSAPP_BOT">Bot</option>
              <option value="MANUAL">Manual</option>
            </select>
            <select
              value={entregaFilter}
              onChange={(e) => setEntregaFilter(e.target.value)}
              className="px-2 py-2 rounded-xl text-xs font-medium border border-stone-200 bg-stone-50 text-stone-700"
            >
              <option value="ALL">Logíst.: Todas</option>
              <option value="ENTREGA">Entrega</option>
              <option value="RETIRADA">Retirada</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
          {error}
        </div>
      )}

      {loading && !report ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-caramel-600" />
        </div>
      ) : report ? (
        <>
          {/* Grid de 6 KPIs Financeiros Executivos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Faturamento Bruto (Válidos)
                </span>
                <div className="w-9 h-9 rounded-xl bg-chocolate-50 text-chocolate-700 flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-chocolate-900 mt-2">
                {formatCurrency(report.resumo.faturamentoBruto)}
              </p>
              <div className="mt-2 text-xs text-stone-500 space-y-0.5">
                <div className="flex justify-between">
                  <span>Produtos:</span>
                  <span className="font-semibold text-stone-700">
                    {formatCurrency(report.resumo.subtotalProdutos)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Taxas de entrega:</span>
                  <span className="font-semibold text-stone-700">
                    {formatCurrency(report.resumo.totalTaxasEntrega)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Ticket médio ({report.resumo.pedidosValidos} pedidos):</span>
                  <span className="font-bold text-chocolate-800">
                    {formatCurrency(report.resumo.ticketMedio)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Entradas Recebidas & A Receber
                </span>
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <ArrowDownLeft className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-blue-800 mt-2">
                {formatCurrency(report.resumo.totalEntradasRecebidas)}
              </p>
              <div className="mt-2 text-xs text-stone-500 space-y-0.5">
                <div className="flex justify-between">
                  <span>Saldo a receber (ativos):</span>
                  <span className="font-bold text-amber-700">
                    {formatCurrency(report.resumo.totalAReceber)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Orçamentos em aberto ({report.resumo.orcamentosAbertos}):</span>
                  <span className="font-semibold text-stone-700">
                    {formatCurrency(report.resumo.valorOrcamentosAbertos)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-emerald-200 bg-gradient-to-br from-emerald-50/60 to-white shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Receita Líquida em Caixa
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-emerald-800 mt-2">
                {formatCurrency(report.resumo.receitaLiquidaCaixa)}
              </p>
              <div className="mt-2 text-xs text-emerald-900 space-y-0.5">
                <div className="flex justify-between">
                  <span>Entradas − Estornados:</span>
                  <span className="font-bold">{formatCurrency(report.resumo.receitaLiquidaCaixa)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Líquido após estornos pendentes:</span>
                  <span className="font-extrabold text-emerald-950">
                    {formatCurrency(report.resumo.receitaLiquidaDisponivel)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-orange-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-700">
                  Estornos & Devoluções
                </span>
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
                  <RotateCcw className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-orange-800 mt-2">
                {formatCurrency(report.resumo.totalEstornado + report.resumo.totalEstornosPendentes)}
              </p>
              <div className="mt-2 text-xs text-stone-600 space-y-0.5">
                <div className="flex justify-between">
                  <span className="text-teal-700 font-semibold">Estornos concluídos:</span>
                  <span className="font-bold text-teal-800">
                    {formatCurrency(report.resumo.totalEstornado)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-orange-700 font-semibold">
                    Pendentes na fila ({report.resumo.pedidosAguardandoEstorno}):
                  </span>
                  <span className="font-extrabold text-orange-800">
                    {formatCurrency(report.resumo.totalEstornosPendentes)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Volume & Conversão
                </span>
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-chocolate-900 mt-2">
                {report.resumo.totalTransacoes}{' '}
                <span className="text-sm font-semibold text-stone-400">transações</span>
              </p>
              <div className="mt-2 text-xs text-stone-500 space-y-0.5">
                <div className="flex justify-between">
                  <span>Concluídos / Entregues:</span>
                  <span className="font-bold text-emerald-700">{report.resumo.pedidosConcluidos}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cancelados + Estornos ({report.resumo.taxaCancelamento}%):</span>
                  <span className="font-bold text-rose-700">
                    {report.resumo.pedidosCancelados + report.resumo.pedidosAguardandoEstorno}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Logística & Canais
                </span>
                <div className="w-9 h-9 rounded-xl bg-caramel-50 text-caramel-700 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2.5 space-y-1.5 text-xs">
                {report.porOrigem.map((o) => (
                  <div key={o.origem} className="flex items-center justify-between">
                    <span className="flex items-center space-x-1 font-semibold text-stone-700">
                      {o.origem === 'WHATSAPP_BOT' ? (
                        <Bot className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <UserCheck className="w-3.5 h-3.5 text-stone-500" />
                      )}
                      <span>{o.origem === 'WHATSAPP_BOT' ? 'Bot WhatsApp' : 'Balcão / Manual'}</span>
                    </span>
                    <span className="font-bold text-chocolate-900">
                      {o.quantidade} ({o.percentual}%) • {formatCurrency(o.faturamentoBruto)}
                    </span>
                  </div>
                ))}
                <div className="pt-1 border-t border-stone-100 flex items-center justify-between text-stone-600">
                  {report.porTipoEntrega.map((e) => (
                    <span key={e.tipoEntrega} className="flex items-center space-x-1">
                      {e.tipoEntrega === 'ENTREGA' ? (
                        <Truck className="w-3 h-3 text-chocolate-600" />
                      ) : (
                        <Store className="w-3 h-3 text-caramel-600" />
                      )}
                      <span>
                        {e.tipoEntrega === 'ENTREGA' ? 'Entregas' : 'Retiradas'}:{' '}
                        <strong>{e.quantidade}</strong>
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Quebras Analíticas: Forma de Pagamento + Evolução Diária */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Por Forma de Pagamento */}
            <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2">
                  <CreditCard className="w-4 h-4 text-caramel-600" />
                  <span>Movimentação por Forma de Pagamento</span>
                </h2>
              </div>

              {report.porFormaPagamento.length > 0 ? (
                <div className="space-y-3">
                  {report.porFormaPagamento.map((m) => (
                    <div key={m.forma} className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-chocolate-900">
                          {FORMA_LABELS[m.forma] || m.forma}{' '}
                          <span className="text-stone-400 font-medium">({m.quantidade} pedidos)</span>
                        </span>
                        <span className="font-extrabold text-emerald-700">
                          Líquido: {formatCurrency(m.liquido)} ({m.percentual}%)
                        </span>
                      </div>
                      <div className="w-full bg-stone-200 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-caramel-500 to-emerald-500 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(2, m.percentual))}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap justify-between gap-2 text-[11px] text-stone-500">
                        <span>Recebido: {formatCurrency(m.recebido)}</span>
                        <span>Estornado: {formatCurrency(m.estornado)}</span>
                        {m.estornoPendente > 0 && (
                          <span className="text-orange-700 font-bold">
                            Pendente devolução: {formatCurrency(m.estornoPendente)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-400 py-6 text-center">Nenhuma transação no período.</p>
              )}

              {/* Distribuição por Status */}
              <div className="pt-3 border-t border-stone-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">
                  Distribuição por Status
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {report.porStatus
                    .filter((s) => s.quantidade > 0)
                    .map((s) => (
                      <div
                        key={s.status}
                        className="p-2 rounded-xl border border-stone-200 bg-white text-xs space-y-0.5"
                      >
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            STATUS_META[s.status]?.badge || 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          {STATUS_META[s.status]?.label || s.status}
                        </span>
                        <p className="font-extrabold text-chocolate-900 text-sm">
                          {s.quantidade}{' '}
                          <span className="text-[11px] font-semibold text-stone-500">
                            • {formatCurrency(s.status === 'AGUARDANDO_ESTORNO' ? s.valorDevolucao : s.valorTotal)}
                          </span>
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Evolução Diária */}
            <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-caramel-600" />
                  <span>Evolução Diária de Transações</span>
                </h2>
                <span className="text-[11px] text-stone-400">{report.evolucaoDiaria.length} dia(s) com movimento</span>
              </div>

              {report.evolucaoDiaria.length > 0 ? (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {report.evolucaoDiaria.map((d) => {
                    const grossPct = Math.round((d.faturamentoBruto / maxDailyGross) * 100);
                    const recPct = Math.round((d.recebido / maxDailyGross) * 100);
                    return (
                      <div key={d.data} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/70 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-chocolate-900">
                            {d.label}{' '}
                            <span className="text-stone-400 font-normal">
                              ({d.totalPedidos} ped.{d.cancelados > 0 ? ` • ${d.cancelados} canc.` : ''})
                            </span>
                          </span>
                          <div className="flex items-center space-x-2 text-[11px]">
                            <span className="font-semibold text-stone-600">
                              Bruto: {formatCurrency(d.faturamentoBruto)}
                            </span>
                            <span className="font-extrabold text-emerald-700">
                              Líq: {formatCurrency(d.liquido)}
                            </span>
                          </div>
                        </div>
                        <div className="w-full bg-stone-200 rounded-full h-2 relative overflow-hidden">
                          <div
                            className="bg-caramel-400/70 h-2 rounded-full absolute left-0 top-0"
                            style={{ width: `${Math.min(100, grossPct)}%` }}
                          />
                          <div
                            className="bg-emerald-500 h-2 rounded-full absolute left-0 top-0"
                            style={{ width: `${Math.min(100, recPct)}%` }}
                          />
                        </div>
                        {(d.estornado > 0 || d.estornoPendente > 0) && (
                          <div className="text-[10px] text-orange-700 font-semibold flex gap-3">
                            {d.estornado > 0 && <span>Estornado: {formatCurrency(d.estornado)}</span>}
                            {d.estornoPendente > 0 && (
                              <span>Devolução pendente: {formatCurrency(d.estornoPendente)}</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-stone-400 py-6 text-center">Sem movimentação diária para exibir.</p>
              )}
            </div>
          </div>

          {/* Ranking de Produtos + Ranking de Clientes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2">
                <Award className="w-4 h-4 text-caramel-600" />
                <span>Produtos Mais Vendidos (Pedidos Válidos)</span>
              </h2>
              {report.rankingProdutos.length > 0 ? (
                <div className="divide-y divide-stone-100 max-h-[300px] overflow-y-auto">
                  {report.rankingProdutos.map((prod, idx) => (
                    <div key={`${prod.nomeProduto}-${idx}`} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-chocolate-900 truncate">
                          <span className="text-caramel-600 mr-1.5">#{idx + 1}</span>
                          {prod.nomeProduto}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          {prod.quantidadeTotal} {prod.unidade}(s) em {prod.pedidosCount} pedido(s)
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-extrabold text-chocolate-900">{formatCurrency(prod.faturamento)}</p>
                        <p className="text-[10px] font-semibold text-emerald-700">{prod.percentual}% dos itens</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-400 py-6 text-center">Nenhum produto vendido neste filtro.</p>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2">
                <Users className="w-4 h-4 text-caramel-600" />
                <span>Principais Clientes no Período</span>
              </h2>
              {report.rankingClientes.length > 0 ? (
                <div className="divide-y divide-stone-100 max-h-[300px] overflow-y-auto">
                  {report.rankingClientes.map((cli, idx) => (
                    <div key={cli.clienteId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-chocolate-900 truncate">
                          <span className="text-caramel-600 mr-1.5">#{idx + 1}</span>
                          {cli.nome}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          {formatPhone(cli.telefone)} • {cli.pedidosValidos} pedido(s) válido(s)
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-extrabold text-chocolate-900">{formatCurrency(cli.faturamentoTotal)}</p>
                        <p className="text-[10px] text-stone-500">Ticket: {formatCurrency(cli.ticketMedio)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone-400 py-6 text-center">Nenhum cliente com pedidos válidos neste filtro.</p>
              )}
            </div>
          </div>

          {/* Extrato Analítico Detalhado de Todas as Transações */}
          <div className="bg-white rounded-2xl border border-warmborder shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-warmborder flex flex-wrap items-center justify-between gap-2 bg-stone-50/70">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-chocolate-900">
                  Extrato Detalhado de Todas as Transações
                </h2>
                <p className="text-[11px] text-stone-500">
                  Clique em qualquer linha para abrir os detalhes completos do pedido.
                </p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-chocolate-100 text-chocolate-800">
                {report.transacoes.length} registro(s)
              </span>
            </div>

            {report.transacoes.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-stone-100/80 text-stone-500 uppercase text-[10px] font-extrabold tracking-wider border-b border-stone-200">
                      <th className="py-3 px-4">Data / Pedido</th>
                      <th className="py-3 px-3">Cliente & Canal</th>
                      <th className="py-3 px-3">Itens</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Pagamento</th>
                      <th className="py-3 px-3 text-right">Bruto</th>
                      <th className="py-3 px-3 text-right">Recebido</th>
                      <th className="py-3 px-3 text-right">A Receber</th>
                      <th className="py-3 px-3 text-right">Estorno / Devol.</th>
                      <th className="py-3 px-4 text-right">Líquido Caixa</th>
                      <th className="py-3 px-2 text-center no-print">Ver</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {report.transacoes.map((tx) => {
                      const stMeta = STATUS_META[tx.status] || {
                        label: tx.status,
                        badge: 'bg-stone-100 text-stone-700',
                      };
                      const payMeta = PAYMENT_META[tx.statusPagamento] || {
                        label: tx.statusPagamento,
                        badge: 'bg-stone-100 text-stone-700',
                      };
                      return (
                        <tr
                          key={tx.id}
                          onClick={() => onSelectOrder(tx)}
                          className={`hover:bg-chocolate-50/50 transition-colors cursor-pointer ${
                            tx.status === 'AGUARDANDO_ESTORNO'
                              ? 'bg-orange-50/40'
                              : tx.status === 'CANCELADO'
                              ? 'bg-rose-50/20'
                              : ''
                          }`}
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-extrabold text-chocolate-900 block">{tx.numero}</span>
                            <span className="text-[11px] text-stone-400">{formatDateTime(tx.createdAt)}</span>
                          </td>

                          <td className="py-3 px-3">
                            <p className="font-bold text-stone-900 line-clamp-1">{tx.cliente.nome}</p>
                            <div className="flex items-center space-x-1.5 text-[10px] text-stone-500 mt-0.5">
                              <span>{tx.origem === 'WHATSAPP_BOT' ? 'Bot WA' : 'Manual'}</span>
                              <span>•</span>
                              <span>{tx.tipoEntrega === 'ENTREGA' ? 'Entrega' : 'Retirada'}</span>
                            </div>
                          </td>

                          <td className="py-3 px-3 max-w-[220px]">
                            <p className="text-[11px] text-stone-700 line-clamp-2">
                              {tx.itens.map((it) => `${it.quantidade}x ${it.nomeProduto}`).join(', ')}
                            </p>
                            {tx.motivoCancelamento && (
                              <p className="text-[10px] text-rose-600 font-semibold mt-0.5 line-clamp-1">
                                Motivo: {tx.motivoCancelamento}
                              </p>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${stMeta.badge}`}>
                              {stMeta.label}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full block w-fit ${payMeta.badge}`}>
                              {payMeta.label}
                            </span>
                            <span className="text-[10px] text-stone-400 mt-0.5 block">
                              {FORMA_LABELS[tx.formaPagamento] || tx.formaPagamento}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-right font-semibold text-stone-700 whitespace-nowrap">
                            {formatCurrency(tx.financeiro.valorBruto)}
                          </td>

                          <td className="py-3 px-3 text-right font-bold text-blue-700 whitespace-nowrap">
                            {tx.financeiro.valorRecebido > 0 ? formatCurrency(tx.financeiro.valorRecebido) : '—'}
                          </td>

                          <td className="py-3 px-3 text-right font-semibold text-amber-700 whitespace-nowrap">
                            {tx.financeiro.valorAReceber > 0 ? formatCurrency(tx.financeiro.valorAReceber) : '—'}
                          </td>

                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            {tx.financeiro.valorEstornoPendente > 0 ? (
                              <div>
                                <span className="font-extrabold text-orange-700 block">
                                  Pendente: {formatCurrency(tx.financeiro.valorEstornoPendente)}
                                </span>
                                {tx.chavePixEstorno && (
                                  <span className="text-[10px] text-orange-800 font-mono inline-flex items-center space-x-0.5">
                                    <KeyRound className="w-2.5 h-2.5" />
                                    <span className="truncate max-w-[110px]">{tx.chavePixEstorno}</span>
                                  </span>
                                )}
                              </div>
                            ) : tx.financeiro.valorEstornado > 0 ? (
                              <div>
                                <span className="font-bold text-teal-700 block">
                                  -{formatCurrency(tx.financeiro.valorEstornado)}
                                </span>
                                {tx.estornadoEm && (
                                  <span className="text-[10px] text-stone-400 block">
                                    {formatDateTime(tx.estornadoEm)}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-stone-300">—</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right font-extrabold text-emerald-800 whitespace-nowrap">
                            {formatCurrency(tx.financeiro.valorLiquidoCaixa)}
                          </td>

                          <td className="py-3 px-2 text-center no-print">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectOrder(tx);
                              }}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-chocolate-800 hover:bg-stone-100"
                              title="Abrir detalhes do pedido"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-chocolate-50/90 border-t-2 border-chocolate-200 font-extrabold text-chocolate-950 text-xs">
                      <td className="py-3.5 px-4" colSpan={5}>
                        TOTAL GERAL ({report.resumo.totalTransacoes} transações • {report.resumo.pedidosValidos}{' '}
                        pedidos válidos)
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        {formatCurrency(report.resumo.faturamentoBruto)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-blue-800 whitespace-nowrap">
                        {formatCurrency(report.resumo.totalEntradasRecebidas)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-amber-800 whitespace-nowrap">
                        {formatCurrency(report.resumo.totalAReceber)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-orange-800 whitespace-nowrap">
                        {formatCurrency(report.resumo.totalEstornado + report.resumo.totalEstornosPendentes)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-emerald-800 whitespace-nowrap">
                        {formatCurrency(report.resumo.receitaLiquidaCaixa)}
                      </td>
                      <td className="no-print" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-stone-400 text-sm">
                Nenhuma transação encontrada para os filtros selecionados.
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
