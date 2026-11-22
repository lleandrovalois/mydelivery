import React, { useState } from 'react';
import {
  X,
  MessageCircle,
  Receipt,
  Trash2,
  CheckCircle,
  Clock,
  Truck,
  Store,
  DollarSign,
  AlertCircle,
  Bot,
  User,
  MapPin,
  Calendar,
} from 'lucide-react';
import { Order, OrderStatus, PaymentStatus } from '../types/index.ts';
import { formatCurrency, formatDateTime, formatPhone } from '../services/api.ts';

interface OrderModalProps {
  order: Order | null;
  chavePix: string;
  onClose: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onUpdatePayment: (orderId: string, statusPagamento: PaymentStatus, formaPagamento?: string) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenTicket: (order: Order) => void;
}

export const OrderModal: React.FC<OrderModalProps> = ({
  order,
  chavePix,
  onClose,
  onUpdateStatus,
  onUpdatePayment,
  onDeleteOrder,
  onOpenTicket,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!order) return null;

  const handleOpenWhatsApp = () => {
    let phone = order.cliente.telefone.replace(/\D/g, '');
    if (!phone.startsWith('55') && phone.length <= 11) {
      phone = `55${phone}`;
    }

    const msg = `Olá ${order.cliente.nome}! 🧁 Aqui é da *Doceria & Salgateria Sabor Real* sobre o seu pedido *${order.numero}*.\n\n` +
      `Total: ${formatCurrency(order.total)} | Sinal 50%: ${formatCurrency(order.valorSinal)}\nChave Pix: ${chavePix}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden border border-warmborder max-h-[92vh] flex flex-col">
        {/* Cabeçalho */}
        <div className="px-6 py-4 bg-gradient-to-r from-chocolate-800 to-chocolate-700 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="font-extrabold text-xl bg-white/10 px-3 py-1 rounded-xl">
              {order.numero}
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-base">{order.cliente.nome}</span>
                {order.origem === 'WHATSAPP_BOT' ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 flex items-center space-x-1">
                    <Bot className="w-3 h-3" />
                    <span>WhatsApp Bot</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-stone-200">
                    Balcão
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-300">Criado em {formatDateTime(order.createdAt)}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-stone-50/50">
          {/* Status do Kanban & Mudança Rápida */}
          <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-400 block mb-2">
              Status Atual da Encomenda no Kanban
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'NOVO_ORCAMENTO', label: '1. Novo / Orçamento' },
                { id: 'CONFIRMADO', label: '2. Confirmado' },
                { id: 'EM_PRODUCAO', label: '3. Em Produção' },
                { id: 'PRONTO_ENTREGA', label: '4. Pronto / Saiu' },
                { id: 'CONCLUIDO', label: '5. Concluído' },
                { id: 'CANCELADO', label: 'Cancelar Pedido' },
              ].map((st) => {
                const isActive = order.status === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => onUpdateStatus(order.id, st.id as OrderStatus)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                      isActive
                        ? 'bg-chocolate-700 text-white shadow-sm ring-2 ring-chocolate-700/30'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dados do Cliente e Entrega */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
                Dados do Cliente
              </span>
              <p className="font-bold text-sm text-chocolate-900">{order.cliente.nome}</p>
              <p className="text-xs text-stone-600 flex items-center">
                <span>Telefone: {formatPhone(order.cliente.telefone)}</span>
              </p>
              <button
                onClick={handleOpenWhatsApp}
                className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Conversar no WhatsApp</span>
              </button>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
                Logística de Entrega
              </span>
              <div className="flex items-center space-x-1.5 font-bold text-sm text-chocolate-900">
                {order.tipoEntrega === 'ENTREGA' ? (
                  <>
                    <Truck className="w-4 h-4 text-chocolate-700" />
                    <span>Entrega no Endereço</span>
                  </>
                ) : (
                  <>
                    <Store className="w-4 h-4 text-caramel-600" />
                    <span>Retirada no Balcão</span>
                  </>
                )}
              </div>
              <p className="text-xs text-stone-600 flex items-center">
                <Calendar className="w-3.5 h-3.5 mr-1 text-stone-400" />
                <span>{formatDateTime(order.dataHoraEntrega)}</span>
              </p>
              {order.tipoEntrega === 'ENTREGA' && order.cliente.endereco && (
                <p className="text-xs text-stone-500 flex items-start">
                  <MapPin className="w-3.5 h-3.5 mr-1 shrink-0 mt-0.5 text-stone-400" />
                  <span>{order.cliente.endereco}</span>
                </p>
              )}
            </div>
          </div>

          {/* Itens do Pedido */}
          <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
              Itens Encomendados
            </span>
            <div className="divide-y divide-stone-100">
              {order.itens.map((item, idx) => (
                <div key={idx} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-chocolate-900 text-sm">
                      {item.quantidade}x {item.nomeProduto}
                    </span>
                    <span className="text-stone-400 ml-1.5">({item.unidade})</span>
                    {item.observacao && (
                      <p className="text-amber-800 font-medium bg-amber-50 px-2 py-0.5 rounded mt-1 inline-block">
                        Obs: {item.observacao}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-stone-400 block text-[11px]">
                      {formatCurrency(item.precoUnitario)} un.
                    </span>
                    <span className="font-bold text-chocolate-900 text-sm">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Totais */}
            <div className="pt-3 border-t border-stone-100 space-y-1.5 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal dos Itens:</span>
                <span className="font-semibold">{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Taxa de Entrega:</span>
                <span className="font-semibold">{formatCurrency(order.taxaEntrega)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-chocolate-900 pt-1 border-t border-stone-200">
                <span>Total do Pedido:</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-caramel-700 bg-caramel-50 p-2 rounded-xl">
                <span>Valor do Sinal de 50% (Reserva):</span>
                <span>{formatCurrency(order.valorSinal)}</span>
              </div>
            </div>
          </div>

          {/* Status do Pagamento */}
          <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
              Gerenciar Pagamento
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => onUpdatePayment(order.id, 'PENDENTE')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  order.statusPagamento === 'PENDENTE'
                    ? 'bg-amber-100 border-amber-300 text-amber-900 ring-2 ring-amber-400/30'
                    : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                ⏳ Sinal Pendente
              </button>

              <button
                onClick={() => onUpdatePayment(order.id, 'SINAL_PAGO')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  order.statusPagamento === 'SINAL_PAGO'
                    ? 'bg-blue-100 border-blue-300 text-blue-900 ring-2 ring-blue-400/30'
                    : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                ✅ Sinal 50% Pago
              </button>

              <button
                onClick={() => onUpdatePayment(order.id, 'PAGO_INTEGRAL')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  order.statusPagamento === 'PAGO_INTEGRAL'
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-900 ring-2 ring-emerald-400/30'
                    : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                💎 100% Quitado
              </button>
            </div>
          </div>

          {/* Observações Gerais */}
          {order.observacoesGerais && (
            <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200/60">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900 block mb-1">
                Observações Gerais do Cliente / Pedido
              </span>
              <p className="text-xs text-amber-950 leading-relaxed">{order.observacoesGerais}</p>
            </div>
          )}
        </div>

        {/* Rodapé de Ações */}
        <div className="p-4 bg-white border-t border-warmborder flex items-center justify-between">
          <div>
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="flex items-center space-x-1.5 text-xs text-rose-600 hover:text-rose-700 font-semibold p-2 rounded-lg hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Excluir</span>
              </button>
            ) : (
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-rose-700">Confirmar exclusão?</span>
                <button
                  onClick={() => onDeleteOrder(order.id)}
                  className="px-2 py-1 bg-rose-600 text-white rounded text-xs font-bold hover:bg-rose-700"
                >
                  Sim
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 bg-stone-200 text-stone-700 rounded text-xs font-medium"
                >
                  Não
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onOpenTicket(order)}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 transition-colors"
            >
              <Receipt className="w-4 h-4 text-stone-600" />
              <span>Ver Comanda</span>
            </button>

            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-chocolate-700 hover:bg-chocolate-800 text-white shadow-sm transition-colors"
            >
              Concluir Edição
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
