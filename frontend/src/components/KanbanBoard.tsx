import React, { useState } from 'react';
import {
  Search,
  Filter,
  Sparkles,
  Calendar,
  ChefHat,
  Truck,
  CheckCircle,
  Clock,
  Bot,
} from 'lucide-react';
import { Order, OrderStatus } from '../types/index.ts';
import { OrderCard } from './OrderCard.tsx';
import { formatCurrency } from '../services/api.ts';

interface KanbanBoardProps {
  orders: Order[];
  chavePix: string;
  onOpenDetails: (order: Order) => void;
  onOpenTicket: (order: Order) => void;
  onUpdateStatus: (orderId: string, newStatus: OrderStatus) => void;
}

const COLUMNS: {
  id: OrderStatus;
  title: string;
  subtitle: string;
  icon: any;
  color: string;
  badgeBg: string;
}[] = [
  {
    id: 'NOVO_ORCAMENTO',
    title: 'Novo / Orçamento',
    subtitle: 'Bot WhatsApp & Balcão (Aguardando Sinal 50%)',
    icon: Sparkles,
    color: 'text-amber-700 border-amber-300',
    badgeBg: 'bg-amber-100 text-amber-800',
  },
  {
    id: 'CONFIRMADO',
    title: 'Confirmado / Agendado',
    subtitle: 'Sinal 50% validado na agenda',
    icon: Calendar,
    color: 'text-blue-700 border-blue-300',
    badgeBg: 'bg-blue-100 text-blue-800',
  },
  {
    id: 'EM_PRODUCAO',
    title: 'Em Produção',
    subtitle: 'Massa, fornos e confeitaria',
    icon: ChefHat,
    color: 'text-caramel-700 border-caramel-300',
    badgeBg: 'bg-caramel-100 text-caramel-800',
  },
  {
    id: 'PRONTO_ENTREGA',
    title: 'Pronto / Saiu p/ Entrega',
    subtitle: 'Embalado para retirada ou motoboy',
    icon: Truck,
    color: 'text-purple-700 border-purple-300',
    badgeBg: 'bg-purple-100 text-purple-800',
  },
  {
    id: 'CONCLUIDO',
    title: 'Concluído',
    subtitle: 'Entregue e 100% quitado',
    icon: CheckCircle,
    color: 'text-emerald-700 border-emerald-300',
    badgeBg: 'bg-emerald-100 text-emerald-800',
  },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  orders,
  chavePix,
  onOpenDetails,
  onOpenTicket,
  onUpdateStatus,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrigin, setSelectedOrigin] = useState<string>('ALL');
  const [selectedPayment, setSelectedPayment] = useState<string>('ALL');

  // Próximo status sequencial
  const getNextStatus = (current: OrderStatus): OrderStatus | null => {
    switch (current) {
      case 'NOVO_ORCAMENTO':
        return 'CONFIRMADO';
      case 'CONFIRMADO':
        return 'EM_PRODUCAO';
      case 'EM_PRODUCAO':
        return 'PRONTO_ENTREGA';
      case 'PRONTO_ENTREGA':
        return 'CONCLUIDO';
      default:
        return null;
    }
  };

  // Status anterior
  const getPrevStatus = (current: OrderStatus): OrderStatus | null => {
    switch (current) {
      case 'CONCLUIDO':
        return 'PRONTO_ENTREGA';
      case 'PRONTO_ENTREGA':
        return 'EM_PRODUCAO';
      case 'EM_PRODUCAO':
        return 'CONFIRMADO';
      case 'CONFIRMADO':
        return 'NOVO_ORCAMENTO';
      default:
        return null;
    }
  };

  // Filtros aplicados
  const filteredOrders = orders.filter((order) => {
    if (order.status === 'CANCELADO') return false;

    // Busca textual
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchNum = order.numero.toLowerCase().includes(term);
      const matchNome = order.cliente.nome.toLowerCase().includes(term);
      const matchPhone = order.cliente.telefone.includes(term);
      const matchItens = order.itens.some((it) => it.nomeProduto.toLowerCase().includes(term));
      if (!matchNum && !matchNome && !matchPhone && !matchItens) return false;
    }

    // Origem
    if (selectedOrigin !== 'ALL' && order.origem !== selectedOrigin) {
      return false;
    }

    // Pagamento
    if (selectedPayment !== 'ALL' && order.statusPagamento !== selectedPayment) {
      return false;
    }

    return true;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Barra de Filtros e Busca */}
      <div className="bg-white rounded-2xl p-4 border border-warmborder shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
          <input
            type="text"
            placeholder="Buscar por #pedido, cliente, item..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-caramel-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Filtro Origem */}
          <select
            value={selectedOrigin}
            onChange={(e) => setSelectedOrigin(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs font-medium border border-stone-200 bg-stone-50 text-stone-700 focus:outline-none focus:ring-2 focus:ring-caramel-500"
          >
            <option value="ALL">Todas as Origens</option>
            <option value="WHATSAPP_BOT">🤖 Somente Bot WhatsApp</option>
            <option value="MANUAL">👤 Somente Balcão / Manual</option>
          </select>

          {/* Filtro Pagamento */}
          <select
            value={selectedPayment}
            onChange={(e) => setSelectedPayment(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs font-medium border border-stone-200 bg-stone-50 text-stone-700 focus:outline-none focus:ring-2 focus:ring-caramel-500"
          >
            <option value="ALL">Todos os Pagamentos</option>
            <option value="PENDENTE">Sinal Pendente</option>
            <option value="SINAL_PAGO">Sinal 50% Pago</option>
            <option value="PAGO_INTEGRAL">100% Quitado</option>
          </select>
        </div>
      </div>

      {/* Colunas do Kanban */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-start">
        {COLUMNS.map((col) => {
          const colOrders = filteredOrders.filter((o) => o.status === col.id);
          const colTotal = colOrders.reduce((sum, o) => sum + o.total, 0);
          const Icon = col.icon;

          return (
            <div
              key={col.id}
              className="bg-stone-100/60 rounded-3xl p-3 border border-stone-200/80 min-h-[580px] flex flex-col"
            >
              {/* Header da Coluna */}
              <div className="p-2 mb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <Icon className={`w-4 h-4 ${col.color.split(' ')[0]}`} />
                    <h3 className="font-bold text-sm text-chocolate-900">{col.title}</h3>
                  </div>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.badgeBg}`}
                  >
                    {colOrders.length}
                  </span>
                </div>
                <p className="text-[11px] text-stone-400 mt-0.5 leading-tight">{col.subtitle}</p>

                {colOrders.length > 0 && (
                  <p className="text-[11px] font-semibold text-chocolate-700 mt-1">
                    Total: {formatCurrency(colTotal)}
                  </p>
                )}
              </div>

              {/* Lista de Cards da Coluna */}
              <div className="space-y-3 flex-1 overflow-y-auto pr-0.5 max-h-[750px]">
                {colOrders.length > 0 ? (
                  colOrders.map((order) => {
                    const nextSt = getNextStatus(order.status);
                    const prevSt = getPrevStatus(order.status);

                    return (
                      <OrderCard
                        key={order.id}
                        order={order}
                        chavePix={chavePix}
                        onOpenDetails={onOpenDetails}
                        onOpenTicket={onOpenTicket}
                        onAdvanceStatus={
                          nextSt ? () => onUpdateStatus(order.id, nextSt) : undefined
                        }
                        onBackStatus={
                          prevSt ? () => onUpdateStatus(order.id, prevSt) : undefined
                        }
                      />
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center h-40 rounded-2xl border border-dashed border-stone-200 text-stone-400 text-xs p-4 text-center">
                    <span>Nenhum pedido nesta etapa</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
