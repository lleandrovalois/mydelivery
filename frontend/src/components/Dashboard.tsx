import React from 'react';
import {
  DollarSign,
  Clock,
  ChefHat,
  TrendingUp,
  AlertTriangle,
  Bot,
  UserCheck,
  Calendar,
  ArrowRight,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { DashboardStats, Order } from '../types/index.ts';
import { formatCurrency, formatDateTime } from '../services/api.ts';

interface DashboardProps {
  nomeLoja: string;
  nomeAtendenteBot: string;
  percentualSinal: number;
  stats: DashboardStats | null;
  periodo: string;
  onChangePeriodo: (p: string) => void;
  onSelectOrder: (order: Order) => void;
  onGoToKanban: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  nomeLoja,
  nomeAtendenteBot,
  percentualSinal,
  stats,
  periodo,
  onChangePeriodo,
  onSelectOrder,
  onGoToKanban,
}) => {
  if (!stats) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-caramel-600"></div>
      </div>
    );
  }

  const { kpis, contagemOrigem, contagemStatus, proximasEntregas } = stats;
  const totalPorCanal = (contagemOrigem?.WHATSAPP_BOT || 0) + (contagemOrigem?.MANUAL || 0);
  const botPercent =
    totalPorCanal > 0 ? Math.round(((contagemOrigem?.WHATSAPP_BOT || 0) / totalPorCanal) * 100) : 0;

  const periodos = [
    { id: 'hoje', label: 'Hoje' },
    { id: '7d', label: '7 dias' },
    { id: '30d', label: '30 dias' },
    { id: 'todos', label: 'Tudo' },
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-chocolate-800 via-chocolate-700 to-caramel-800 text-white p-6 sm:p-8 shadow-lg shadow-chocolate-900/10">
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-caramel-500/30 text-caramel-200 border border-caramel-400/30 mb-3">
              Painel de Produção & Vendas
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{nomeLoja}</h1>
            <p className="mt-2 text-sm sm:text-base text-stone-200 leading-relaxed">
              Acompanhe em tempo real os pedidos fechados pela{' '}
              <strong className="text-caramel-300">{nomeAtendenteBot} (Bot WhatsApp)</strong> e pelo balcão, a fila da cozinha e as próximas entregas.
            </p>
          </div>

          <div className="flex items-center space-x-1 bg-white/10 p-1 rounded-xl w-fit backdrop-blur-sm">
            {periodos.map((p) => (
              <button
                key={p.id}
                onClick={() => onChangePeriodo(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  periodo === p.id ? 'bg-white text-chocolate-900 shadow-sm' : 'text-stone-200 hover:bg-white/10'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="absolute right-4 -bottom-10 opacity-10 pointer-events-none hidden md:block">
          <Bot className="w-64 h-64 text-caramel-200" />
        </div>
      </div>

      {/* Alerta de Estornos Pendentes (aparece somente quando houver devoluções na fila) */}
      {(kpis.aguardandoEstorno ?? 0) > 0 && (
        <div className="bg-orange-50 border-2 border-orange-300 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-700 block">
                Devoluções / Estornos Pendentes
              </span>
              <p className="text-sm font-extrabold text-orange-950">
                {kpis.aguardandoEstorno} pedido(s) cancelado(s) aguardando devolução — Total a devolver:{' '}
                <span className="text-orange-700">{formatCurrency(kpis.valorAguardandoEstorno ?? 0)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToKanban}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
          >
            <span>Resolver no Kanban</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Grid de KPIs Financeiros e Operacionais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Faturamento Confirmado</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-chocolate-800 mt-2">{formatCurrency(kpis.faturamentoTotal)}</p>
          <div className="mt-2 text-xs text-stone-500 space-y-0.5">
            <div className="flex justify-between">
              <span className="text-emerald-700 font-semibold">Recebido:</span>
              <span className="font-bold text-emerald-700">{formatCurrency(kpis.valorRecebido ?? 0)}</span>
            </div>
            <div className="flex justify-between">
              <span>A receber:</span>
              <span className="font-semibold text-stone-700">{formatCurrency(kpis.valorAReceber ?? 0)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Aguardando Sinal ({percentualSinal}%)
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">{kpis.pendentesSinal}</p>
          <div className="mt-3 text-xs text-amber-700 font-medium">
            Orçamentos em aberto: <strong>{formatCurrency(kpis.valorOrcamentosPendentes ?? 0)}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Na Cozinha (Produção)</span>
            <div className="w-10 h-10 rounded-xl bg-caramel-50 text-caramel-700 flex items-center justify-center">
              <ChefHat className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-caramel-700 mt-2">{kpis.emProducao}</p>
          <div className="mt-3 text-xs text-stone-500">
            Hoje: <strong>{kpis.pedidosHoje}</strong> confirmado(s) ({formatCurrency(kpis.faturamentoHoje)})
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Ticket Médio</span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-chocolate-800 mt-2">{formatCurrency(kpis.ticketMedio)}</p>
          <div className="mt-3 text-xs text-stone-500">Média por pedido confirmado</div>
        </div>
      </div>

      {/* Próximas Entregas + Canais & Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-warmborder shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-warmborder">
            <div className="flex items-center space-x-2">
              <Calendar className="w-5 h-5 text-caramel-600" />
              <h2 className="text-lg font-bold text-chocolate-800">Próximas Entregas / Retiradas</h2>
            </div>
            <button
              onClick={onGoToKanban}
              className="text-xs font-semibold text-caramel-700 hover:text-caramel-800 flex items-center space-x-1 hover:underline"
            >
              <span>Ver Kanban Completo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-stone-100">
            {proximasEntregas && proximasEntregas.length > 0 ? (
              proximasEntregas.map((order) => (
                <div
                  key={order.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-chocolate-50/50 px-2 rounded-xl transition-colors cursor-pointer"
                  onClick={() => onSelectOrder(order)}
                >
                  <div className="flex items-start space-x-3">
                    <div
                      className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                        order.isAtrasado
                          ? 'bg-rose-600'
                          : order.isUrgente24h
                          ? 'bg-amber-500 animate-ping'
                          : 'bg-caramel-500'
                      }`}
                    />
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-sm text-chocolate-800">{order.numero}</span>
                        <span className="text-sm font-semibold text-stone-800">{order.cliente.nome}</span>
                        {order.origem === 'WHATSAPP_BOT' ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center space-x-1">
                            <Bot className="w-3 h-3" />
                            <span>Bot</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                            Manual
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-stone-500">
                        <span className="font-medium text-chocolate-700">
                          {order.tipoEntrega === 'ENTREGA' ? 'Entrega' : 'Retirada'}
                        </span>
                        <span>•</span>
                        <span className="font-semibold text-stone-700">{formatDateTime(order.dataHoraEntrega)}</span>
                        {order.isUrgente24h && (
                          <span className="inline-flex items-center text-[11px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            Próximas 24h
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-stone-500 mt-1 line-clamp-1">
                        {order.itens?.map((it) => `${it.quantidade}x ${it.nomeProduto}`).join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end space-x-3 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-chocolate-800">{formatCurrency(order.total)}</p>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          order.statusPagamento === 'PAGO_INTEGRAL'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.statusPagamento === 'SINAL_PAGO'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {order.statusPagamento === 'PAGO_INTEGRAL'
                          ? 'Pago 100%'
                          : order.statusPagamento === 'SINAL_PAGO'
                          ? `Sinal ${percentualSinal}% Pago`
                          : 'Sinal Pendente'}
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectOrder(order);
                      }}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-chocolate-800 hover:bg-white transition-colors"
                      title="Ver Detalhes do Pedido"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-stone-400 py-6 text-center">Nenhuma entrega pendente.</p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm">
            <h3 className="text-sm font-bold text-chocolate-800 uppercase tracking-wider mb-4">Canais de Entrada</h3>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="flex items-center space-x-1 text-emerald-700">
                    <Bot className="w-4 h-4" />
                    <span>WhatsApp Bot ({nomeAtendenteBot})</span>
                  </span>
                  <span className="text-stone-700">
                    {contagemOrigem?.WHATSAPP_BOT || 0} ({botPercent}%)
                  </span>
                </div>
                <div className="w-full bg-stone-100 rounded-full h-2.5 overflow-hidden">
                  <div className="bg-emerald-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${botPercent}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="flex items-center space-x-1 text-stone-700">
                    <UserCheck className="w-4 h-4" />
                    <span>Balcão / Manual</span>
                  </span>
                  <span className="text-stone-700">
                    {contagemOrigem?.MANUAL || 0} ({100 - botPercent}%)
                  </span>
                </div>
                <div className="w-full bg-stone-100 rounded-full h-2.5 overflow-hidden">
                  <div className="bg-stone-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${100 - botPercent}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm">
            <h3 className="text-sm font-bold text-chocolate-800 uppercase tracking-wider mb-3">Fase dos Pedidos</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-amber-50 text-amber-900 font-medium">
                <span>Novos / Orçamento</span>
                <span className="font-bold">{contagemStatus?.NOVO_ORCAMENTO || 0}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-blue-50 text-blue-900 font-medium">
                <span>Confirmados / Agendados</span>
                <span className="font-bold">{contagemStatus?.CONFIRMADO || 0}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-orange-50 text-orange-900 font-medium">
                <span>Em Produção (Cozinha)</span>
                <span className="font-bold">{contagemStatus?.EM_PRODUCAO || 0}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-purple-50 text-purple-900 font-medium">
                <span>Prontos / Saiu Entrega</span>
                <span className="font-bold">{contagemStatus?.PRONTO_ENTREGA || 0}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-emerald-50 text-emerald-900 font-medium">
                <span>Concluídos & Entregues</span>
                <span className="font-bold">{contagemStatus?.CONCLUIDO || 0}</span>
              </div>
              {(contagemStatus?.AGUARDANDO_ESTORNO || 0) > 0 && (
                <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-orange-100 text-orange-900 font-bold">
                  <span>Aguardando Devolução</span>
                  <span>{contagemStatus?.AGUARDANDO_ESTORNO || 0}</span>
                </div>
              )}
              {(contagemStatus?.CANCELADO || 0) > 0 && (
                <div className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-rose-50 text-rose-900 font-medium">
                  <span>Cancelados</span>
                  <span className="font-bold">{contagemStatus?.CANCELADO || 0}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
