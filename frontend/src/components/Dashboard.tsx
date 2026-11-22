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
  CheckCircle2,
} from 'lucide-react';
import { DashboardStats, Order } from '../types/index.ts';
import { formatCurrency, formatDateTime } from '../services/api.ts';

interface DashboardProps {
  stats: DashboardStats | null;
  onSelectOrder: (order: Order) => void;
  onGoToKanban: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  stats,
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
  const botPercent = totalPorCanal > 0
    ? Math.round(((contagemOrigem?.WHATSAPP_BOT || 0) / totalPorCanal) * 100)
    : 0;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Banner de Boas-Vindas */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-chocolate-800 via-chocolate-700 to-caramel-800 text-white p-6 sm:p-8 shadow-lg shadow-chocolate-900/10">
        <div className="relative z-10 max-w-3xl">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-caramel-500/30 text-caramel-200 border border-caramel-400/30 mb-3">
            ✨ Painel de Produção & Vendas
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Doceria & Salgateria Sabor Real
          </h1>
          <p className="mt-2 text-sm sm:text-base text-stone-200 leading-relaxed">
            Acompanhe em tempo real as encomendas fechadas pela <strong className="text-caramel-300">Ana (Bot WhatsApp)</strong> e pelo balcão, a fila da cozinha e as próximas entregas.
          </p>
        </div>
        <div className="absolute right-4 -bottom-10 opacity-15 pointer-events-none hidden md:block">
          <Bot className="w-64 h-64 text-caramel-200" />
        </div>
      </div>

      {/* Grid de KPIs Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* KPI 1: Faturamento Total */}
        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Faturamento Total</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-chocolate-800 mt-2">
            {formatCurrency(kpis.faturamentoTotal)}
          </p>
          <div className="mt-3 flex items-center text-xs text-stone-500">
            <span className="text-emerald-600 font-semibold flex items-center mr-1">
              Hoje: {formatCurrency(kpis.faturamentoHoje)}
            </span>
            <span>• {kpis.pedidosHoje} pedido(s) hoje</span>
          </div>
        </div>

        {/* KPI 2: Pedidos Pendentes (Sinal 50%) */}
        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Aguardando Sinal (50%)</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">
            {kpis.pendentesSinal}
          </p>
          <div className="mt-3 flex items-center text-xs text-amber-700 font-medium">
            <span>Aguardando conferência do Pix</span>
          </div>
        </div>

        {/* KPI 3: Em Produção (Cozinha) */}
        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Na Cozinha (Produção)</span>
            <div className="w-10 h-10 rounded-xl bg-caramel-50 text-caramel-700 flex items-center justify-center">
              <ChefHat className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-caramel-700 mt-2">
            {kpis.emProducao}
          </p>
          <div className="mt-3 flex items-center text-xs text-stone-500">
            <span>Fornos e bancadas ativas</span>
          </div>
        </div>

        {/* KPI 4: Ticket Médio */}
        <div className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Ticket Médio</span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-chocolate-800 mt-2">
            {formatCurrency(kpis.ticketMedio)}
          </p>
          <div className="mt-3 flex items-center text-xs text-stone-500">
            <span>Média por encomenda</span>
          </div>
        </div>
      </div>

      {/* Seção Central: Próximas Entregas Prioritárias + Distribuição Bot vs Balcão */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna 1 & 2: Próximas Entregas (com alerta para as próximas 24h) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-warmborder shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-warmborder">
            <div className="flex items-center space-x-2">
              <Calendar className="w-5 h-5 text-caramel-600" />
              <h2 className="text-lg font-bold text-chocolate-800">
                Próximas Entregas / Retiradas
              </h2>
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
              proximasEntregas.map((order) => {
                return (
                  <div
                    key={order.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-chocolate-50/50 px-2 rounded-xl transition-colors cursor-pointer"
                    onClick={() => onSelectOrder(order)}
                  >
                    <div className="flex items-start space-x-3">
                      <div
                        className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                          order.isUrgente24h
                            ? 'bg-rose-500 animate-ping'
                            : 'bg-caramel-500'
                        }`}
                      />
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-sm text-chocolate-800">
                            {order.numero}
                          </span>
                          <span className="text-sm font-semibold text-stone-800">
                            {order.cliente.nome}
                          </span>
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
                            {order.tipoEntrega === 'ENTREGA' ? '🛵 Entrega' : '🎁 Retirada'}
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-stone-700">
                            {formatDateTime(order.dataHoraEntrega)}
                          </span>
                          {order.isUrgente24h && (
                            <span className="inline-flex items-center text-[11px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Próximas 24 horas!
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
                        <p className="text-sm font-bold text-chocolate-800">
                          {formatCurrency(order.total)}
                        </p>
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
                            ? 'Sinal 50% Pago'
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
                );
              })
            ) : (
              <p className="text-sm text-stone-400 py-6 text-center">
                Nenhuma entrega pendente para as próximas horas.
              </p>
            )}
          </div>
        </div>

        {/* Coluna 3: Métricas de Canais & Status */}
        <div className="space-y-6">
          {/* Card: Canais de Venda */}
          <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm">
            <h3 className="text-sm font-bold text-chocolate-800 uppercase tracking-wider mb-4">
              Canais de Entrada
            </h3>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="flex items-center space-x-1 text-emerald-700">
                    <Bot className="w-4 h-4" />
                    <span>WhatsApp Bot (Ana)</span>
                  </span>
                  <span className="text-stone-700">
                    {contagemOrigem?.WHATSAPP_BOT || 0} ({botPercent}%)
                  </span>
                </div>
                <div className="w-full bg-stone-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${botPercent}%` }}
                  />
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
                  <div
                    className="bg-stone-500 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${100 - botPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 p-3 rounded-xl bg-chocolate-50 text-xs text-chocolate-800">
              💡 <strong>Dica de Automação:</strong> O agente de IA no n8n responde em segundos pelo WhatsApp, consulta preços no cardápio e salva o pedido direto no Kanban com 50% de sinal solicitado.
            </div>
          </div>

          {/* Card: Distribuição de Status */}
          <div className="bg-white rounded-2xl p-6 border border-warmborder shadow-sm">
            <h3 className="text-sm font-bold text-chocolate-800 uppercase tracking-wider mb-3">
              Fase das Encomendas
            </h3>
            <div className="space-y-2.5 text-xs">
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
