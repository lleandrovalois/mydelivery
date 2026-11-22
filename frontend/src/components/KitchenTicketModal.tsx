import React, { useState } from 'react';
import { X, Printer, Copy, Check, Receipt } from 'lucide-react';
import { Order } from '../types/index.ts';
import { formatCurrency, formatDateTime, formatPhone } from '../services/api.ts';

interface KitchenTicketModalProps {
  order: Order | null;
  onClose: () => void;
}

export const KitchenTicketModal: React.FC<KitchenTicketModalProps> = ({ order, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = () => {
    let text = `=====================================\n`;
    text += `🧁 DOCERIA & SALGATERIA SABOR REAL\n`;
    text += `COMANDA DE PRODUÇÃO - ${order.numero}\n`;
    text += `=====================================\n`;
    text += `Origem: ${order.origem === 'WHATSAPP_BOT' ? 'BOT WHATSAPP' : 'MANUAL / BALCÃO'}\n`;
    text += `Cliente: ${order.cliente.nome}\n`;
    text += `Telefone: ${formatPhone(order.cliente.telefone)}\n`;
    text += `Tipo: ${order.tipoEntrega === 'ENTREGA' ? '🛵 ENTREGA' : '🎁 RETIRADA NO BALCÃO'}\n`;
    text += `Data/Hora: ${formatDateTime(order.dataHoraEntrega)}\n`;
    if (order.tipoEntrega === 'ENTREGA' && order.cliente.endereco) {
      text += `Endereço: ${order.cliente.endereco}\n`;
    }
    text += `-------------------------------------\n`;
    text += `ITENS PARA PREPARO:\n`;
    order.itens.forEach((item, idx) => {
      text += `${idx + 1}. [${item.quantidade}x] ${item.nomeProduto} (${item.unidade})\n`;
      if (item.observacao) {
        text += `   ⚠️ Obs: ${item.observacao}\n`;
      }
    });
    text += `-------------------------------------\n`;
    text += `Subtotal: ${formatCurrency(order.subtotal)}\n`;
    text += `Taxa Entrega: ${formatCurrency(order.taxaEntrega)}\n`;
    text += `TOTAL: ${formatCurrency(order.total)}\n`;
    text += `Pagamento: ${
      order.statusPagamento === 'PAGO_INTEGRAL'
        ? 'QUITADO 100%'
        : order.statusPagamento === 'SINAL_PAGO'
        ? `SINAL 50% PAGO (${formatCurrency(order.valorSinal)})`
        : 'PENDENTE'
    } (${order.formaPagamento})\n`;
    if (order.observacoesGerais) {
      text += `Obs Geral: ${order.observacoesGerais}\n`;
    }
    text += `=====================================\n`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-warmborder max-h-[90vh] flex flex-col">
        {/* Cabeçalho Superior da Janela */}
        <div className="px-6 py-4 bg-chocolate-800 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Receipt className="w-5 h-5 text-caramel-400" />
            <h3 className="font-bold text-base">Comanda de Cozinha</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual da Comanda (Formato Cupom Térmico) */}
        <div className="p-6 overflow-y-auto flex-1 bg-stone-50">
          <div
            id="kitchen-ticket-print"
            className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm font-mono text-xs text-stone-800 space-y-4"
          >
            {/* Header Loja */}
            <div className="text-center border-b border-dashed border-stone-300 pb-3">
              <h2 className="font-bold text-sm tracking-wider uppercase text-chocolate-900">
                Doceria & Salgateria Sabor Real
              </h2>
              <p className="text-[11px] text-stone-500">Comanda de Produção e Entrega</p>
              <div className="mt-2 inline-block px-3 py-1 bg-chocolate-100 text-chocolate-900 font-extrabold text-base rounded-md">
                PEDIDO {order.numero}
              </div>
            </div>

            {/* Metadados da Entrega */}
            <div className="border-b border-dashed border-stone-300 pb-3 space-y-1">
              <div>
                <span className="font-bold">ORIGEM: </span>
                <span className={order.origem === 'WHATSAPP_BOT' ? 'text-emerald-700 font-bold' : ''}>
                  {order.origem === 'WHATSAPP_BOT' ? 'BOT WHATSAPP (ANA)' : 'BALCÃO / MANUAL'}
                </span>
              </div>
              <div>
                <span className="font-bold">CLIENTE: </span>
                <span>{order.cliente.nome}</span>
              </div>
              <div>
                <span className="font-bold">TELEFONE: </span>
                <span>{formatPhone(order.cliente.telefone)}</span>
              </div>
              <div>
                <span className="font-bold">DATA/HORA: </span>
                <span className="font-bold underline">{formatDateTime(order.dataHoraEntrega)}</span>
              </div>
              <div>
                <span className="font-bold">TIPO: </span>
                <span className="font-bold uppercase">
                  {order.tipoEntrega === 'ENTREGA' ? '🛵 ENTREGA' : '🎁 RETIRADA NO BALCÃO'}
                </span>
              </div>
              {order.tipoEntrega === 'ENTREGA' && order.cliente.endereco && (
                <div>
                  <span className="font-bold">ENDEREÇO: </span>
                  <span>{order.cliente.endereco}</span>
                </div>
              )}
            </div>

            {/* Lista dos Itens */}
            <div className="border-b border-dashed border-stone-300 pb-3">
              <p className="font-bold uppercase tracking-wider text-chocolate-900 mb-2">
                ITENS PARA PRODUÇÃO:
              </p>
              <div className="space-y-2">
                {order.itens.map((item, idx) => (
                  <div key={idx} className="bg-stone-50 p-2 rounded-lg border border-stone-200">
                    <div className="flex justify-between items-start font-bold">
                      <span className="text-chocolate-800">
                        [{item.quantidade}x {item.unidade}] {item.nomeProduto}
                      </span>
                    </div>
                    {item.observacao && (
                      <p className="text-[11px] text-amber-800 font-semibold mt-0.5 bg-amber-50 p-1 rounded">
                        ⚠️ Obs: {item.observacao}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Totais & Pagamento */}
            <div className="space-y-1 border-b border-dashed border-stone-300 pb-3">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              {order.taxaEntrega > 0 && (
                <div className="flex justify-between">
                  <span>Taxa de Entrega:</span>
                  <span>{formatCurrency(order.taxaEntrega)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm text-chocolate-900 pt-1 border-t border-stone-200">
                <span>TOTAL:</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
              <div className="flex justify-between text-[11px] pt-1">
                <span>Status Pagamento:</span>
                <span className="font-bold uppercase">
                  {order.statusPagamento === 'PAGO_INTEGRAL'
                    ? 'QUITADO 100%'
                    : order.statusPagamento === 'SINAL_PAGO'
                    ? `SINAL 50% PAGO (${formatCurrency(order.valorSinal)})`
                    : 'PENDENTE'}
                </span>
              </div>
            </div>

            {/* Observações Gerais */}
            {order.observacoesGerais && (
              <div className="bg-chocolate-50 p-2.5 rounded-lg border border-chocolate-200 text-chocolate-900">
                <span className="font-bold block uppercase text-[10px]">Observações Gerais:</span>
                <p className="text-[11px] mt-0.5">{order.observacoesGerais}</p>
              </div>
            )}

            <div className="text-center text-[10px] text-stone-400 pt-1">
              Impresso via Painel Doceria Sabor Real
            </div>
          </div>
        </div>

        {/* Rodapé de Ações */}
        <div className="p-4 bg-white border-t border-warmborder flex items-center justify-end space-x-2">
          <button
            onClick={handleCopyText}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copiar Texto</span>
              </>
            )}
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-chocolate-700 hover:bg-chocolate-800 text-white shadow-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Comanda</span>
          </button>
        </div>
      </div>
    </div>
  );
};
