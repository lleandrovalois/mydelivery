import React, { useState, useEffect } from 'react';
import {
  X,
  MessageCircle,
  Receipt,
  Trash2,
  Truck,
  Store,
  Bot,
  MapPin,
  Calendar,
  Edit2,
  Save,
  AlertTriangle,
  Send,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  RotateCcw,
  KeyRound,
  XCircle,
} from 'lucide-react';
import { Courier, Order, OrderStatus, PaymentStatus } from '../types/index.ts';
import {
  api,
  buildWhatsAppUrl,
  formatCurrency,
  formatDateTime,
  formatPhone,
  toLocalDateTimeInput,
} from '../services/api.ts';

interface OrderModalProps {
  order: Order | null;
  nomeLoja: string;
  chavePix: string;
  percentualSinal: number;
  onClose: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onUpdatePayment: (orderId: string, statusPagamento: PaymentStatus, formaPagamento?: string) => void;
  onUpdateOrder: (orderId: string, data: any) => Promise<void>;
  onOrderMutated?: (updated: Order) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenTicket: (order: Order) => void;
}

export const OrderModal: React.FC<OrderModalProps> = ({
  order,
  nomeLoja,
  chavePix,
  percentualSinal,
  onClose,
  onUpdateStatus,
  onUpdatePayment,
  onUpdateOrder,
  onOrderMutated,
  onDeleteOrder,
  onOpenTicket,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [editTipoEntrega, setEditTipoEntrega] = useState<'ENTREGA' | 'RETIRADA'>('ENTREGA');
  const [editDataHora, setEditDataHora] = useState('');
  const [editTaxaEntrega, setEditTaxaEntrega] = useState<number>(0);
  const [editFormaPagamento, setEditFormaPagamento] = useState<string>('PIX');
  const [editEndereco, setEditEndereco] = useState('');
  const [editObs, setEditObs] = useState('');

  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [selectedCourierId, setSelectedCourierId] = useState<string>('');
  const [manualCourierPhone, setManualCourierPhone] = useState<string>('');
  const [dispatching, setDispatching] = useState(false);
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedTrackLink, setCopiedTrackLink] = useState(false);

  const [incidentMsg, setIncidentMsg] = useState('');
  const [sendingIncidentMsg, setSendingIncidentMsg] = useState(false);
  const [incidentFeedback, setIncidentFeedback] = useState<string | null>(null);

  // Estados do Fluxo de Cancelamento e Devolução / Estorno
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelPixKey, setCancelPixKey] = useState('');
  const [cancellingOrder, setCancellingOrder] = useState(false);

  const [refundPixKey, setRefundPixKey] = useState('');
  const [refundObs, setRefundObs] = useState('');
  const [savingRefundInfo, setSavingRefundInfo] = useState(false);
  const [confirmingRefund, setConfirmingRefund] = useState(false);
  const [refundFeedback, setRefundFeedback] = useState<string | null>(null);
  const [copiedRefundPix, setCopiedRefundPix] = useState(false);

  useEffect(() => {
    api.getCouriers().then((list) => setCouriers(list.filter((c) => c.ativo))).catch(() => {});
  }, []);

  useEffect(() => {
    if (order) {
      setEditTipoEntrega(order.tipoEntrega);
      setEditDataHora(toLocalDateTimeInput(new Date(order.dataHoraEntrega)));
      setEditTaxaEntrega(order.taxaEntrega);
      setEditFormaPagamento(order.formaPagamento);
      setEditEndereco(order.enderecoEntrega || order.cliente.endereco || '');
      setEditObs(order.observacoesGerais || '');
      setSelectedCourierId(order.entregadorId || '');
      setManualCourierPhone('');
      setDispatchFeedback(null);
      setIncidentFeedback(null);
      setEditing(false);
      setConfirmDelete(false);
      setShowCancelForm(false);
      setCancelReason('');
      setCancelPixKey(order.chavePixEstorno || '');
      setRefundPixKey(order.chavePixEstorno || '');
      setRefundObs(order.estornoObs || '');
      setRefundFeedback(null);
      if (order.ocorrenciaMotivo) {
        setIncidentMsg(
          `Olá, *${order.cliente.nome}*! Aqui é da *${nomeLoja}* sobre a entrega do seu pedido *${order.numero}*.\n\n` +
            `Nosso entregador nos avisou sobre um imprevisto: *${order.ocorrenciaMotivo}*` +
            `${order.ocorrenciaObs ? ` (${order.ocorrenciaObs})` : ''}.\n\n` +
            `Pode nos responder por aqui para combinarmos rapidinho?`
        );
      } else {
        setIncidentMsg('');
      }
    }
  }, [order?.id, order?.ocorrenciaMotivo, order?.ocorrenciaObs, order?.chavePixEstorno, order?.estornoObs, nomeLoja]);

  if (!order) return null;

  const exactPaidAmount =
    order.statusPagamento === 'PAGO_INTEGRAL'
      ? Math.round(order.total * 100) / 100
      : order.statusPagamento === 'SINAL_PAGO'
      ? Math.round(order.valorSinal * 100) / 100
      : 0;
  const isRefundPending = order.status === 'AGUARDANDO_ESTORNO';
  const isCancelled = order.status === 'CANCELADO';

  const handleConfirmCancelOrder = async () => {
    try {
      setCancellingOrder(true);
      const updated = await api.cancelOrder(order.id, {
        motivo: cancelReason.trim() || undefined,
        chavePixEstorno: cancelPixKey.trim() || undefined,
      });
      if (onOrderMutated) onOrderMutated(updated);
      setShowCancelForm(false);
    } catch (err: any) {
      alert(err?.message || 'Erro ao cancelar pedido');
    } finally {
      setCancellingOrder(false);
    }
  };

  const handleSaveRefundInfo = async () => {
    try {
      setSavingRefundInfo(true);
      setRefundFeedback(null);
      const updated = await api.updateOrderRefund(order.id, {
        chavePixEstorno: refundPixKey.trim(),
        estornoObs: refundObs.trim(),
      });
      if (onOrderMutated) onOrderMutated(updated);
      setRefundFeedback('Chave Pix / observação de estorno salva com sucesso!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao salvar chave Pix');
    } finally {
      setSavingRefundInfo(false);
    }
  };

  const handleConfirmRefundCompleted = async () => {
    try {
      setConfirmingRefund(true);
      setRefundFeedback(null);
      const updated = await api.confirmOrderRefund(order.id, {
        chavePixEstorno: refundPixKey.trim() || undefined,
        estornoObs: refundObs.trim() || undefined,
      });
      if (onOrderMutated) onOrderMutated(updated);
    } catch (err: any) {
      alert(err?.message || 'Erro ao confirmar devolução');
    } finally {
      setConfirmingRefund(false);
    }
  };

  const handleCopyRefundPix = () => {
    const key = refundPixKey.trim();
    if (!key) return;
    navigator.clipboard.writeText(key);
    setCopiedRefundPix(true);
    setTimeout(() => setCopiedRefundPix(false), 2500);
  };

  const orderDeliveryAddress = order.enderecoEntrega || order.cliente.endereco || '';
  const recentAddresses = (order.cliente.enderecos || []).map((a) => a.endereco).filter(Boolean);
  const activeIncident = Boolean(order.ocorrenciaMotivo && !order.ocorrenciaResolvida && order.status !== 'CONCLUIDO');
  const currentMagicLink = order.deliveryToken
    ? `${window.location.origin}/entrega/${order.deliveryToken}`
    : '';
  const customerTrackingLink = order.trackingToken
    ? `${window.location.origin}/acompanhar/${order.trackingToken}`
    : '';

  const handleCopyTrackLink = () => {
    if (!customerTrackingLink) return;
    navigator.clipboard.writeText(customerTrackingLink);
    setCopiedTrackLink(true);
    setTimeout(() => setCopiedTrackLink(false), 2500);
  };

  const handleDispatch = async (enviarWhatsApp: boolean) => {
    try {
      setDispatching(true);
      setDispatchFeedback(null);
      const res = await api.dispatchOrder(order.id, {
        entregadorId: selectedCourierId || undefined,
        telefoneEntregador: !selectedCourierId ? manualCourierPhone || undefined : undefined,
        enviarWhatsApp,
      });
      if (onOrderMutated) onOrderMutated(res.pedido);
      if (enviarWhatsApp) {
        setDispatchFeedback(
          res.whatsappEnviado
            ? 'Link mágico enviado no WhatsApp do entregador com sucesso!'
            : 'Link gerado! (Informe um entregador/WhatsApp para envio automático ou copie o link abaixo.)'
        );
      } else {
        setDispatchFeedback('Link mágico de entrega gerado! Copie e envie ao entregador.');
      }
    } catch (err: any) {
      alert(err?.message || 'Erro ao despachar pedido');
    } finally {
      setDispatching(false);
    }
  };

  const handleCopyLink = () => {
    if (!currentMagicLink) return;
    navigator.clipboard.writeText(currentMagicLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleNotifyIncidentCustomer = async () => {
    try {
      setSendingIncidentMsg(true);
      setIncidentFeedback(null);
      const res = await api.notifyOrderIncidentCustomer(order.id, incidentMsg);
      if (onOrderMutated) onOrderMutated(res.pedido);
      setIncidentFeedback('Aviso enviado ao cliente no WhatsApp com sucesso!');
    } catch (err: any) {
      alert(err?.message || 'Erro ao enviar aviso ao cliente');
    } finally {
      setSendingIncidentMsg(false);
    }
  };

  const handleResolveIncident = async () => {
    try {
      const updated = await api.resolveOrderIncident(order.id);
      if (onOrderMutated) onOrderMutated(updated);
    } catch {
      alert('Erro ao marcar ocorrência como resolvida');
    }
  };

  const handleOpenWhatsApp = () => {
    const msg =
      `Olá ${order.cliente.nome}! Aqui é da *${nomeLoja}* sobre o seu pedido *${order.numero}*.\n\n` +
      `Total: ${formatCurrency(order.total)}` +
      (percentualSinal > 0 ? ` | Sinal (${percentualSinal}%): ${formatCurrency(order.valorSinal)}` : '') +
      (chavePix ? `\nChave Pix: ${chavePix}` : '');
    window.open(buildWhatsAppUrl(order.cliente.telefone, msg), '_blank');
  };

  const handleSaveEdit = async () => {
    try {
      setSavingEdit(true);
      await onUpdateOrder(order.id, {
        tipoEntrega: editTipoEntrega,
        dataHoraEntrega: editDataHora ? new Date(editDataHora).toISOString() : undefined,
        taxaEntrega: editTipoEntrega === 'RETIRADA' ? 0 : Number(editTaxaEntrega) || 0,
        formaPagamento: editFormaPagamento,
        enderecoCliente: editEndereco,
        observacoesGerais: editObs,
      });
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden border border-warmborder max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-gradient-to-r from-chocolate-800 to-chocolate-700 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="font-extrabold text-xl bg-white/10 px-3 py-1 rounded-xl">{order.numero}</span>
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

        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-stone-50/50">
          {/* Ocorrência reportada pelo entregador (vai primeiro para a loja decidir se avisa o cliente) */}
          {activeIncident && (
            <div className="bg-rose-50 border-2 border-rose-300 p-4 rounded-2xl shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-rose-700 flex items-center space-x-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Ocorrência Reportada pelo Entregador</span>
                  </span>
                  <p className="font-extrabold text-sm text-rose-950 mt-1">{order.ocorrenciaMotivo}</p>
                  {order.ocorrenciaObs && (
                    <p className="text-xs text-rose-900 mt-0.5">{order.ocorrenciaObs}</p>
                  )}
                  <p className="text-[11px] text-rose-600 mt-1">
                    {order.entregador?.nome ? `Entregador: ${order.entregador.nome} • ` : ''}
                    {order.ocorrenciaEm ? formatDateTime(order.ocorrenciaEm) : ''} — O cliente ainda não foi avisado automaticamente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResolveIncident}
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 text-[11px] font-bold shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Resolvida</span>
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t border-rose-200">
                <label className="text-[11px] font-bold text-rose-900 block">
                  Mensagem para avisar o cliente (edite se desejar):
                </label>
                <textarea
                  rows={3}
                  value={incidentMsg}
                  onChange={(e) => setIncidentMsg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-rose-200 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={sendingIncidentMsg}
                    onClick={handleNotifyIncidentCustomer}
                    className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingIncidentMsg ? 'Enviando...' : 'Avisar Cliente via WhatsApp'}</span>
                  </button>
                  {order.entregador?.telefone && (
                    <a
                      href={buildWhatsAppUrl(
                        order.entregador.telefone,
                        `Oi ${order.entregador.nome}, vi sua ocorrência no pedido ${order.numero}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-800 hover:bg-rose-100 text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Falar com Entregador</span>
                    </a>
                  )}
                </div>
                {incidentFeedback && (
                  <p className="text-xs font-bold text-emerald-700">{incidentFeedback}</p>
                )}
              </div>
            </div>
          )}

          {/* Painel de Devolução / Estorno Pendente */}
          {isRefundPending && (
            <div className="bg-orange-50 border-2 border-orange-300 p-4 rounded-2xl shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-orange-700 flex items-center space-x-1.5">
                    <RotateCcw className="w-4 h-4" />
                    <span>Aguardando Devolução / Estorno</span>
                  </span>
                  <p className="text-lg font-extrabold text-orange-950 mt-1">
                    Valor exato a devolver: {formatCurrency(order.valorDevolucao || 0)}
                  </p>
                  <p className="text-[11px] text-orange-800 mt-0.5">
                    Valor fixo correspondente exatamente ao que o cliente pagou.
                    {order.canceladoEm ? ` Cancelado em ${formatDateTime(order.canceladoEm)}` : ''}
                    {order.canceladoPor === 'CLIENTE_BOT'
                      ? ' (via WhatsApp Bot)'
                      : order.canceladoPor === 'LOJA'
                      ? ' (pela loja)'
                      : ''}
                    .
                  </p>
                  {order.motivoCancelamento && (
                    <p className="text-xs text-orange-950 mt-1">
                      <strong>Motivo:</strong> {order.motivoCancelamento}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-orange-200">
                <div>
                  <label className="text-[11px] font-bold text-orange-900 flex items-center space-x-1 mb-1">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Chave Pix do Cliente para Devolução</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="CPF, e-mail, telefone ou chave aleatória do cliente..."
                      value={refundPixKey}
                      onChange={(e) => setRefundPixKey(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl text-xs border border-orange-200 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                    />
                    {refundPixKey.trim() && (
                      <button
                        type="button"
                        onClick={handleCopyRefundPix}
                        className="inline-flex items-center space-x-1 px-2.5 py-2 rounded-xl bg-white border border-orange-200 text-orange-800 hover:bg-orange-100 text-xs font-bold shrink-0"
                        title="Copiar chave Pix do cliente"
                      >
                        {copiedRefundPix ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedRefundPix ? 'Copiada' : 'Copiar'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={savingRefundInfo}
                      onClick={handleSaveRefundInfo}
                      className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl bg-orange-200 hover:bg-orange-300 text-orange-950 text-xs font-bold shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingRefundInfo ? '...' : 'Salvar'}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-orange-900 block mb-1">
                    Observação / Referência do Comprovante (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex.: ID do Pix devolvido, banco ou observação..."
                    value={refundObs}
                    onChange={(e) => setRefundObs(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-orange-200 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                {refundFeedback && (
                  <p className="text-xs font-bold text-emerald-700">{refundFeedback}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={confirmingRefund}
                    onClick={handleConfirmRefundCompleted}
                    className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {confirmingRefund
                        ? 'Confirmando Devolução...'
                        : `Confirmar Devolução de ${formatCurrency(order.valorDevolucao || 0)}`}
                    </span>
                  </button>

                  {!refundPixKey.trim() && (
                    <a
                      href={buildWhatsAppUrl(
                        order.cliente.telefone,
                        `Olá, ${order.cliente.nome}! Aqui é da *${nomeLoja}* sobre o cancelamento do pedido *${order.numero}*. Para realizarmos a devolução de *${formatCurrency(
                          order.valorDevolucao || 0
                        )}*, poderia nos informar sua *chave Pix*?`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1.5 px-3 py-2.5 rounded-xl bg-white border border-orange-300 text-orange-900 hover:bg-orange-100 text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Pedir Chave Pix no WhatsApp</span>
                    </a>
                  )}
                </div>
                <p className="text-[11px] text-orange-800">
                  Ao confirmar a devolução, o pedido será movido para <strong>Cancelados (Estornado)</strong> e o cliente receberá a confirmação no WhatsApp.
                </p>
              </div>
            </div>
          )}

          {/* Resumo de Estorno Concluído */}
          {isCancelled && order.statusPagamento === 'ESTORNADO' && (
            <div className="bg-teal-50 border border-teal-300 p-4 rounded-2xl shadow-sm space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-teal-800 flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Devolução / Estorno Concluído</span>
              </span>
              <p className="text-sm font-extrabold text-teal-950">
                Valor devolvido: {formatCurrency(order.valorDevolucao || 0)}
                {order.estornadoEm ? ` em ${formatDateTime(order.estornadoEm)}` : ''}
              </p>
              {order.chavePixEstorno && (
                <p className="text-xs text-teal-900 font-mono">Chave Pix: {order.chavePixEstorno}</p>
              )}
              {order.estornoObs && (
                <p className="text-xs text-teal-800">Referência: {order.estornoObs}</p>
              )}
              {order.motivoCancelamento && (
                <p className="text-xs text-stone-600">Motivo do cancelamento: {order.motivoCancelamento}</p>
              )}
            </div>
          )}

          {/* Status Kanban */}
          <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
              Status Atual do Pedido
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'NOVO_ORCAMENTO', label: '1. Novo / Orçamento' },
                { id: 'CONFIRMADO', label: '2. Confirmado' },
                { id: 'EM_PRODUCAO', label: '3. Em Produção' },
                { id: 'PRONTO_ENTREGA', label: '4. Pronto / Saiu' },
                { id: 'CONCLUIDO', label: '5. Concluído' },
                {
                  id: 'CANCELADO',
                  label: isRefundPending
                    ? 'Aguardando Devolução'
                    : isCancelled
                    ? 'Cancelado'
                    : 'Cancelar Pedido',
                },
              ].map((st) => {
                const isCancelBtn = st.id === 'CANCELADO';
                const isActive = isCancelBtn ? isCancelled || isRefundPending : order.status === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      if (isCancelBtn) {
                        if (!isCancelled && !isRefundPending) {
                          setShowCancelForm((prev) => !prev);
                        }
                        return;
                      }
                      setShowCancelForm(false);
                      onUpdateStatus(order.id, st.id as OrderStatus);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                      isActive
                        ? isCancelBtn
                          ? isRefundPending
                            ? 'bg-orange-600 text-white shadow-sm'
                            : 'bg-rose-600 text-white shadow-sm'
                          : 'bg-chocolate-700 text-white shadow-sm ring-2 ring-chocolate-700/30'
                        : isCancelBtn
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            {/* Painel de Confirmação de Cancelamento */}
            {showCancelForm && !isCancelled && !isRefundPending && (
              <div className="mt-2 p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-rose-800 flex items-center space-x-1.5">
                    <XCircle className="w-4 h-4" />
                    <span>Confirmar Cancelamento do Pedido {order.numero}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCancelForm(false)}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {exactPaidAmount > 0 ? (
                  <div className="p-3 rounded-xl bg-orange-100 border border-orange-300 text-xs text-orange-950 space-y-1">
                    <p className="font-extrabold flex items-center space-x-1.5">
                      <RotateCcw className="w-4 h-4 text-orange-700 shrink-0" />
                      <span>
                        Este pedido possui pagamento de {formatCurrency(exactPaidAmount)} registrado!
                      </span>
                    </p>
                    <p className="text-[11px] text-orange-900">
                      Ao cancelar, ele será enviado automaticamente para a fila{' '}
                      <strong>Devolução / Estorno</strong> com o valor exato de{' '}
                      <strong>{formatCurrency(exactPaidAmount)}</strong> a devolver.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-rose-900">
                    Nenhum pagamento registrado neste pedido. Ele será movido diretamente para{' '}
                    <strong>Cancelados</strong>.
                  </p>
                )}

                <div>
                  <label className="text-[11px] font-bold text-rose-900 block mb-1">
                    Motivo do cancelamento (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex.: Cliente desistiu, mudança de data, falta de ingrediente..."
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-rose-200 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                {exactPaidAmount > 0 && (
                  <div>
                    <label className="text-[11px] font-bold text-orange-900 flex items-center space-x-1 mb-1">
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Chave Pix do cliente para devolução (pode informar agora ou depois)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="CPF, e-mail, telefone ou chave aleatória do cliente..."
                      value={cancelPixKey}
                      onChange={(e) => setCancelPixKey(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs border border-orange-200 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCancelForm(false)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    disabled={cancellingOrder}
                    onClick={handleConfirmCancelOrder}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold text-white shadow-sm ${
                      exactPaidAmount > 0
                        ? 'bg-orange-600 hover:bg-orange-700'
                        : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {cancellingOrder
                      ? 'Cancelando...'
                      : exactPaidAmount > 0
                      ? 'Cancelar e Enviar p/ Devolução'
                      : 'Confirmar Cancelamento'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Dados do Cliente e Entrega / Edição */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">Dados do Cliente</span>
              <p className="font-bold text-sm text-chocolate-900">{order.cliente.nome}</p>
              <p className="text-xs text-stone-600">Telefone: {formatPhone(order.cliente.telefone)}</p>
              <button
                onClick={handleOpenWhatsApp}
                className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Conversar no WhatsApp</span>
              </button>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Logística de Entrega</span>
                {!editing && (
                  <button
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center space-x-1 text-[11px] font-bold text-caramel-700 hover:underline"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Editar</span>
                  </button>
                )}
              </div>

              {!editing ? (
                <>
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
                  {order.tipoEntrega === 'ENTREGA' && orderDeliveryAddress && (
                    <p className="text-xs text-stone-500 flex items-start">
                      <MapPin className="w-3.5 h-3.5 mr-1 shrink-0 mt-0.5 text-stone-400" />
                      <span>{orderDeliveryAddress}</span>
                    </p>
                  )}
                </>
              ) : (
                <div className="space-y-2 pt-1">
                  <select
                    value={editTipoEntrega}
                    onChange={(e) => setEditTipoEntrega(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-stone-200"
                  >
                    <option value="ENTREGA">Entrega no Endereço</option>
                    <option value="RETIRADA">Retirada no Balcão</option>
                  </select>
                  <input
                    type="datetime-local"
                    value={editDataHora}
                    onChange={(e) => setEditDataHora(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-stone-200"
                  />
                  {editTipoEntrega === 'ENTREGA' && (
                    <>
                      <input
                        type="text"
                        placeholder="Endereço de entrega"
                        value={editEndereco}
                        onChange={(e) => setEditEndereco(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-stone-200"
                      />
                      {recentAddresses.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                            Últimos endereços do cliente:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {recentAddresses.slice(0, 5).map((addr, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setEditEndereco(addr)}
                                className={`text-[11px] px-2 py-1 rounded-lg border text-left transition-colors ${
                                  editEndereco === addr
                                    ? 'bg-caramel-100 border-caramel-400 text-chocolate-900 font-semibold'
                                    : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                                }`}
                              >
                                {addr}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        placeholder="Taxa de entrega (R$)"
                        value={editTaxaEntrega}
                        onChange={(e) => setEditTaxaEntrega(parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-stone-200"
                      />
                    </>
                  )}
                  <select
                    value={editFormaPagamento}
                    onChange={(e) => setEditFormaPagamento(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-stone-200"
                  >
                    <option value="PIX">PIX</option>
                    <option value="CARTAO">Cartão</option>
                    <option value="DINHEIRO">Dinheiro</option>
                  </select>
                  <textarea
                    rows={2}
                    placeholder="Observações gerais"
                    value={editObs}
                    onChange={(e) => setEditObs(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-stone-200"
                  />
                  <div className="flex justify-end space-x-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-2.5 py-1 rounded-lg text-xs bg-stone-100 text-stone-700"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={handleSaveEdit}
                      className="inline-flex items-center space-x-1 px-3 py-1 rounded-lg text-xs font-bold bg-caramel-600 text-white hover:bg-caramel-700"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingEdit ? 'Salvando...' : 'Salvar'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Link de Acompanhamento do Cliente */}
          {customerTrackingLink && (
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center space-x-1.5">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span>Link de Acompanhamento do Cliente (Ao Vivo)</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200 px-3 py-2 rounded-xl">
                <span className="text-[11px] font-mono text-emerald-950 truncate">{customerTrackingLink}</span>
                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyTrackLink}
                    className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[11px] font-bold"
                  >
                    {copiedTrackLink ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTrackLink ? 'Copiado' : 'Copiar'}</span>
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      order.cliente.telefone,
                      `Olá, ${order.cliente.nome}! Acompanhe o status do seu pedido *${order.numero}* (${nomeLoja}) em tempo real por este link:\n${customerTrackingLink}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                    title="Enviar link de acompanhamento no WhatsApp do cliente"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={customerTrackingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                    title="Visualizar tela do cliente"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Despacho & Link Mágico do Entregador */}
          {order.tipoEntrega === 'ENTREGA' &&
            order.status !== 'CONCLUIDO' &&
            order.status !== 'CANCELADO' &&
            order.status !== 'AGUARDANDO_ESTORNO' && (
            <div className="bg-white p-4 rounded-2xl border border-purple-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-800 flex items-center space-x-1.5">
                  <Truck className="w-4 h-4 text-purple-600" />
                  <span>Despacho & Link do Entregador</span>
                </span>
                {order.entregador?.nome && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800">
                    {order.entregador.nome}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={selectedCourierId}
                  onChange={(e) => setSelectedCourierId(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs border border-stone-200 bg-stone-50"
                >
                  <option value="">Selecionar entregador cadastrado...</option>
                  {couriers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} ({formatPhone(c.telefone)})
                    </option>
                  ))}
                </select>

                {!selectedCourierId && (
                  <input
                    type="text"
                    placeholder="Ou WhatsApp avulso (DDD + número)"
                    value={manualCourierPhone}
                    onChange={(e) => setManualCourierPhone(e.target.value)}
                    className="px-3 py-2 rounded-xl text-xs border border-stone-200"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dispatching}
                  onClick={() => handleDispatch(true)}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{dispatching ? 'Despachando...' : 'Despachar e Enviar Link no WhatsApp'}</span>
                </button>

                <button
                  type="button"
                  disabled={dispatching}
                  onClick={() => handleDispatch(false)}
                  className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold"
                >
                  <span>Gerar Link</span>
                </button>
              </div>

              {dispatchFeedback && (
                <p className="text-xs font-semibold text-emerald-700">{dispatchFeedback}</p>
              )}

              {currentMagicLink && (
                <div className="flex items-center justify-between gap-2 bg-purple-50/70 border border-purple-200 px-3 py-2 rounded-xl">
                  <span className="text-[11px] font-mono text-purple-950 truncate">{currentMagicLink}</span>
                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-white border border-purple-200 text-purple-800 hover:bg-purple-100 text-[11px] font-bold"
                    >
                      {copiedLink ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedLink ? 'Copiado' : 'Copiar'}</span>
                    </button>
                    <a
                      href={currentMagicLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-white border border-purple-200 text-purple-800 hover:bg-purple-100"
                      title="Abrir tela do entregador"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Itens */}
          <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">Itens do Pedido</span>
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
                    <span className="text-stone-400 block text-[11px]">{formatCurrency(item.precoUnitario)} un.</span>
                    <span className="font-bold text-chocolate-900 text-sm">{formatCurrency(item.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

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
              {percentualSinal > 0 && (
                <div className="flex justify-between text-xs font-semibold text-caramel-700 bg-caramel-50 p-2 rounded-xl">
                  <span>Valor do Sinal ({percentualSinal}%):</span>
                  <span>{formatCurrency(order.valorSinal)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Pagamento */}
          {!isRefundPending && !isCancelled && (
            <div className="bg-white p-4 rounded-2xl border border-warmborder shadow-sm space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
                Gerenciar Pagamento ({order.formaPagamento})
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
                  Pendente
                </button>
                <button
                  onClick={() => onUpdatePayment(order.id, 'SINAL_PAGO')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                    order.statusPagamento === 'SINAL_PAGO'
                      ? 'bg-blue-100 border-blue-300 text-blue-900 ring-2 ring-blue-400/30'
                      : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  Sinal {percentualSinal}% Pago
                </button>
                <button
                  onClick={() => onUpdatePayment(order.id, 'PAGO_INTEGRAL')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                    order.statusPagamento === 'PAGO_INTEGRAL'
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900 ring-2 ring-emerald-400/30'
                      : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  100% Quitado
                </button>
              </div>
              <p className="text-[11px] text-stone-400">
                Ao marcar <strong>Sinal {percentualSinal}% Pago</strong> ou <strong>100% Quitado</strong>, o cliente recebe automaticamente a confirmação no WhatsApp.
              </p>
            </div>
          )}

          {order.observacoesGerais && !editing && (
            <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200/60">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900 block mb-1">
                Observações Gerais
              </span>
              <p className="text-xs text-amber-950 leading-relaxed">{order.observacoesGerais}</p>
            </div>
          )}
        </div>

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
                <span className="text-xs font-bold text-rose-700">Confirmar?</span>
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
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
