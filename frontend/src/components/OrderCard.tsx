import React from 'react';
import {
  MessageCircle,
  Receipt,
  ChevronRight,
  ChevronLeft,
  Clock,
  MapPin,
  Bot,
  User,
  AlertCircle,
  Truck,
  Store,
} from 'lucide-react';
import { Order, OrderStatus } from '../types/index.ts';
import { formatCurrency, formatDateShort } from '../services/api.ts';

interface OrderCardProps {
  order: Order;
  chavePix: string;
  onOpenDetails: (order: Order) => void;
  onOpenTicket: (order: Order) => void;
  onAdvanceStatus?: (order: Order) => void;
  onBackStatus?: (order: Order) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  chavePix,
  onOpenDetails,
  onOpenTicket,
  onAdvanceStatus,
  onBackStatus,
}) => {
  // Gera link do WhatsApp com mensagem de cobrança de sinal ou status
  const handleOpenWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    let phone = order.cliente.telefone.replace(/\D/g, '');
    if (!phone.startsWith('55') && phone.length <= 11) {
      phone = `55${phone}`;
    }

    let textoMensagem = '';
    if (order.status === 'NOVO_ORCAMENTO' || order.statusPagamento === 'PENDENTE') {
      textoMensagem = `Olá, ${order.cliente.nome}! 🧁\n\n` +
        `Recebemos seu pedido *${order.numero}* aqui na *Doceria & Salgateria Sabor Real*!\n\n` +
        `💰 *Valor Total:* ${formatCurrency(order.total)}\n` +
        `📌 *Sinal de 50% para reserva:* ${formatCurrency(order.valorSinal)}\n\n` +
        `🔑 *Chave Pix da Loja:* ${chavePix}\n\n` +
        `Assim que realizar o Pix do sinal, por favor nos envie o comprovante por aqui para colocarmos sua encomenda na agenda de produção! Muito obrigado(a)! ✨`;
    } else if (order.status === 'PRONTO_ENTREGA') {
      textoMensagem = `Olá, ${order.cliente.nome}! 🛵\n\n` +
        `Boas notícias: seu pedido *${order.numero}* já está ${order.tipoEntrega === 'ENTREGA' ? 'a caminho do seu endereço' : 'pronto para retirada no nosso balcão'}! 🧁✨`;
    } else {
      textoMensagem = `Olá, ${order.cliente.nome}! Aqui é da *Doceria & Salgateria Sabor Real* referente ao seu pedido *${order.numero}*. Como podemos te ajudar?`;
    }

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(textoMensagem)}`;
    window.open(url, '_blank');
  };

  const isBot = order.origem === 'WHATSAPP_BOT';
  const isBudget = order.status === 'NOVO_ORCAMENTO';

  return (
    <div
      onClick={() => onOpenDetails(order)}
      className={`group relative bg-white rounded-2xl p-4 border transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md ${
        isBudget && isBot
          ? 'border-emerald-300 ring-2 ring-emerald-400/20 bg-gradient-to-b from-emerald-50/30 to-white'
          : 'border-warmborder hover:border-caramel-300'
      }`}
    >
      {/* Cabeçalho do Card: Número + Origem + Alerta Urgência */}
      <div className="flex items-center justify-between gap-1 mb-2">
        <div className="flex items-center space-x-1.5">
          <span className="font-extrabold text-sm text-chocolate-800 bg-chocolate-50 px-2 py-0.5 rounded-lg border border-chocolate-100">
            {order.numero}
          </span>

          {isBot ? (
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <Bot className="w-3 h-3 text-emerald-600" />
              <span>Bot WhatsApp</span>
            </span>
          ) : (
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 text-stone-700">
              <User className="w-3 h-3 text-stone-500" />
              <span>Manual</span>
            </span>
          )}
        </div>

        {order.isUrgente24h && (
          <span
            className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 flex items-center"
            title="Entrega agendada para as próximas 24 horas"
          >
            <Clock className="w-2.5 h-2.5 mr-0.5" />
            24h
          </span>
        )}
      </div>

      {/* Cliente & Entrega */}
      <div className="mb-2.5">
        <h4 className="font-bold text-sm text-stone-900 group-hover:text-caramel-700 transition-colors line-clamp-1">
          {order.cliente.nome}
        </h4>
        <div className="flex items-center text-xs text-stone-500 mt-0.5 space-x-2">
          <span className="flex items-center text-chocolate-700 font-semibold">
            {order.tipoEntrega === 'ENTREGA' ? (
              <>
                <Truck className="w-3 h-3 mr-1 text-chocolate-600" />
                Entrega
              </>
            ) : (
              <>
                <Store className="w-3 h-3 mr-1 text-caramel-600" />
                Retirada
              </>
            )}
          </span>
          <span>•</span>
          <span className="font-medium text-stone-600">
            {formatDateShort(order.dataHoraEntrega)}
          </span>
        </div>

        {order.tipoEntrega === 'ENTREGA' && order.cliente.endereco && (
          <p className="text-[11px] text-stone-400 mt-1 flex items-start line-clamp-1">
            <MapPin className="w-3 h-3 mr-1 shrink-0 mt-0.5 text-stone-400" />
            {order.cliente.endereco}
          </p>
        )}
      </div>

      {/* Resumo dos Itens */}
      <div className="py-2 px-2.5 rounded-xl bg-chocolate-50/60 border border-chocolate-100/60 mb-3 space-y-1">
        {order.itens.slice(0, 3).map((item, idx) => (
          <div key={idx} className="flex justify-between text-xs text-stone-700">
            <span className="font-medium line-clamp-1">
              <strong className="text-chocolate-800">{item.quantidade}x</strong> {item.nomeProduto}
            </span>
          </div>
        ))}
        {order.itens.length > 3 && (
          <p className="text-[10px] text-stone-400 italic">
            + {order.itens.length - 3} outro(s) item(ns)...
          </p>
        )}
      </div>

      {/* Total e Status de Pagamento */}
      <div className="flex items-center justify-between mb-3 pt-1 border-t border-stone-100">
        <div>
          <span className="text-[10px] uppercase font-bold text-stone-400 block">Total</span>
          <span className="text-sm font-extrabold text-chocolate-900">
            {formatCurrency(order.total)}
          </span>
        </div>

        <div className="text-right">
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${
              order.statusPagamento === 'PAGO_INTEGRAL'
                ? 'bg-emerald-100 text-emerald-800'
                : order.statusPagamento === 'SINAL_PAGO'
                ? 'bg-blue-100 text-blue-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {order.statusPagamento === 'PAGO_INTEGRAL'
              ? '100% Pago'
              : order.statusPagamento === 'SINAL_PAGO'
              ? 'Sinal 50% OK'
              : 'Sinal Pendente'}
          </span>
        </div>
      </div>

      {/* Botões Rápidos de Ação */}
      <div className="flex items-center justify-between gap-1 pt-1 border-t border-stone-100">
        <div className="flex items-center space-x-1">
          {/* Botão WhatsApp wa.me */}
          <button
            onClick={handleOpenWhatsApp}
            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition-colors text-xs font-semibold flex items-center space-x-1"
            title="Abrir WhatsApp com cobrança de sinal ou mensagem de status"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cobrar Sinal</span>
          </button>

          {/* Botão Comanda Cozinha */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpenTicket(order);
            }}
            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors text-xs flex items-center space-x-1"
            title="Ver e Imprimir Comanda de Cozinha"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Comanda</span>
          </button>
        </div>

        {/* Navegação Rápida entre Colunas */}
        <div className="flex items-center space-x-0.5">
          {onBackStatus && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onBackStatus(order);
              }}
              className="p-1 rounded-md text-stone-400 hover:text-chocolate-800 hover:bg-stone-100 transition-colors"
              title="Voltar Coluna Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          {onAdvanceStatus && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAdvanceStatus(order);
              }}
              className="p-1 rounded-md text-caramel-600 hover:text-caramel-800 hover:bg-caramel-50 font-bold transition-colors"
              title="Avançar Próxima Coluna"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
