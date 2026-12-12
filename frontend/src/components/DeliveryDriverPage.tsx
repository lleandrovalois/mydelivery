import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Navigation,
  Phone,
  MessageCircle,
  CheckCircle2,
  AlertTriangle,
  Package,
  Store,
  Clock,
  DollarSign,
  Send,
  Radio,
} from 'lucide-react';
import { PublicDeliveryInfo } from '../types/index.ts';
import { api, buildWhatsAppUrl, formatCurrency, formatDateTime, formatPhone } from '../services/api.ts';

interface DeliveryDriverPageProps {
  token: string;
}

const MOTIVOS_OCORRENCIA = [
  'Cliente ausente / não atende',
  'Endereço não encontrado / incompleto',
  'Imprevisto no trajeto (atraso)',
  'Cliente recusou o pedido',
  'Problema no pagamento / troco',
  'Outro imprevisto',
];

export const DeliveryDriverPage: React.FC<DeliveryDriverPageProps> = ({ token }) => {
  const [info, setInfo] = useState<PublicDeliveryInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [obsEntrega, setObsEntrega] = useState('');
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [obsOcorrencia, setObsOcorrencia] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const [sharingGps, setSharingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastSentAtRef = useRef<number>(0);

  const stopGps = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharingGps(false);
  };

  useEffect(() => {
    return () => stopGps();
  }, []);

  const toggleGpsSharing = () => {
    if (sharingGps) {
      stopGps();
      setGpsStatus('Compartilhamento de localização pausado.');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Seu navegador não suporta GPS.');
      return;
    }
    setGpsStatus('Obtendo sinal de GPS...');
    setSharingGps(true);
    lastSentAtRef.current = 0;

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastSentAtRef.current < 10000) return;
        lastSentAtRef.current = now;
        try {
          await api.updatePublicDeliveryLocation(token, pos.coords.latitude, pos.coords.longitude);
          const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setGpsStatus(`Localização ao vivo enviada às ${hora}`);
        } catch {
          setGpsStatus('Tentando reconectar envio de localização...');
        }
      },
      (err) => {
        stopGps();
        setGpsStatus(
          err.code === 1
            ? 'Permissão de localização negada no aparelho.'
            : 'Não foi possível obter sinal de GPS agora.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  const loadDelivery = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getPublicDelivery(token);
      setInfo(data);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar os dados desta entrega.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDelivery();
  }, [token]);

  const handleComplete = async () => {
    if (!info) return;
    try {
      setSubmitting(true);
      setFeedback(null);
      const res = await api.completePublicDelivery(token, obsEntrega);
      stopGps();
      setFeedback({ type: 'success', text: res.mensagem });
      setObsEntrega('');
      setShowIncidentForm(false);
      await loadDelivery();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Erro ao confirmar entrega' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!motivo.trim()) {
      setFeedback({ type: 'error', text: 'Selecione o motivo da ocorrência antes de enviar.' });
      return;
    }
    try {
      setSubmitting(true);
      setFeedback(null);
      const res = await api.reportPublicDeliveryIncident(token, motivo, obsOcorrencia);
      setFeedback({ type: 'warning', text: res.mensagem });
      setObsOcorrencia('');
      setShowIncidentForm(false);
      await loadDelivery();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Erro ao enviar ocorrência' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 shadow-md text-center space-y-3 max-w-sm w-full">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-caramel-600 mx-auto" />
          <p className="text-sm font-semibold text-stone-600">Carregando dados da entrega...</p>
        </div>
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 shadow-lg border border-rose-200 text-center space-y-3 max-w-sm w-full">
          <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-lg font-extrabold text-stone-900">Link indisponível</h1>
          <p className="text-sm text-stone-600">{error || 'Entrega não encontrada.'}</p>
        </div>
      </div>
    );
  }

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.enderecoEntrega)}`;
  const wazeUrl = `https://waze.com/ul?q=${encodeURIComponent(info.enderecoEntrega)}&navigate=yes`;
  const isFinished = info.status === 'CONCLUIDO' || info.status === 'CANCELADO';

  return (
    <div className="min-h-screen bg-stone-100 pb-10">
      {/* Cabeçalho Mobile */}
      <header className="bg-gradient-to-r from-chocolate-900 to-chocolate-700 text-white px-4 py-5 shadow-md">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5 text-caramel-300 text-xs font-bold uppercase tracking-wider">
              <Store className="w-3.5 h-3.5" />
              <span className="truncate">{info.loja.nomeLoja}</span>
            </div>
            <h1 className="text-xl font-extrabold mt-0.5">Entrega {info.numero}</h1>
            {info.entregador?.nome && (
              <p className="text-xs text-stone-300 mt-0.5">Entregador: {info.entregador.nome}</p>
            )}
          </div>
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-extrabold shrink-0 ${
              info.status === 'CONCLUIDO'
                ? 'bg-emerald-500 text-white'
                : info.status === 'CANCELADO'
                ? 'bg-rose-600 text-white'
                : 'bg-caramel-500 text-white'
            }`}
          >
            {info.status === 'CONCLUIDO'
              ? 'ENTREGUE'
              : info.status === 'CANCELADO'
              ? 'CANCELADO'
              : 'EM ROTA'}
          </span>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-5 space-y-4">
        {feedback && (
          <div
            className={`p-4 rounded-2xl border text-sm font-semibold shadow-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : feedback.type === 'warning'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {info.status === 'CONCLUIDO' && (
          <div className="bg-emerald-600 text-white p-5 rounded-3xl shadow-md text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 mx-auto" />
            <h2 className="text-lg font-extrabold">Entrega Concluída!</h2>
            <p className="text-xs text-emerald-100">
              Confirmada em {formatDateTime(info.entregueEm || info.dataHoraEntrega)}. A loja e o cliente já foram avisados.
            </p>
          </div>
        )}

        {info.ocorrencia && !info.ocorrencia.resolvida && info.status !== 'CONCLUIDO' && (
          <div className="bg-rose-50 border-2 border-rose-300 p-4 rounded-2xl space-y-1">
            <div className="flex items-center space-x-2 text-rose-800 font-extrabold text-xs uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4" />
              <span>Ocorrência enviada para a loja</span>
            </div>
            <p className="text-sm font-bold text-rose-950">{info.ocorrencia.motivo}</p>
            {info.ocorrencia.observacao && (
              <p className="text-xs text-rose-800">{info.ocorrencia.observacao}</p>
            )}
            <p className="text-[11px] text-rose-600">
              A loja recebeu o alerta no painel. Se conseguir finalizar a entrega depois, toque em &quot;Confirmar Entrega&quot; abaixo.
            </p>
          </div>
        )}

        {/* Cobrança na Entrega */}
        <div
          className={`p-4 rounded-2xl border-2 shadow-sm flex items-center justify-between ${
            info.valorACobrar <= 0
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-amber-50 border-amber-400 text-amber-950'
          }`}
        >
          <div className="flex items-center space-x-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                info.valorACobrar <= 0 ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
              }`}
            >
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider block opacity-75">
                Cobrança na entrega
              </span>
              {info.valorACobrar <= 0 ? (
                <p className="text-base font-black text-emerald-800">100% PAGO — Não cobrar</p>
              ) : (
                <p className="text-lg font-black text-amber-950">
                  Cobrar {formatCurrency(info.valorACobrar)}{' '}
                  <span className="text-xs font-bold">({info.formaPagamento})</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Endereço e Cliente */}
        <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-sm space-y-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">Cliente</span>
            <p className="text-lg font-extrabold text-chocolate-900">{info.cliente.nome}</p>
            <p className="text-xs text-stone-500 font-mono">{formatPhone(info.cliente.telefone)}</p>
          </div>

          <div className="pt-3 border-t border-stone-100">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center space-x-1 mb-1">
              <MapPin className="w-3.5 h-3.5 text-caramel-600" />
              <span>Endereço de Entrega</span>
            </span>
            <p className="text-sm font-bold text-stone-800 leading-snug">
              {info.enderecoEntrega || 'Endereço não informado — confirme com a loja'}
            </p>
            <p className="text-xs text-stone-500 flex items-center mt-1.5">
              <Clock className="w-3.5 h-3.5 mr-1 text-stone-400" />
              Previsão: {formatDateTime(info.dataHoraEntrega)}
            </p>
          </div>

          {info.enderecoEntrega && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
              >
                <Navigation className="w-4 h-4" />
                <span>Google Maps</span>
              </a>
              <a
                href={wazeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold shadow-sm"
              >
                <Navigation className="w-4 h-4" />
                <span>Waze</span>
              </a>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <a
              href={`tel:${info.cliente.telefone.replace(/\D/g, '')}`}
              className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold"
            >
              <Phone className="w-4 h-4" />
              <span>Ligar Cliente</span>
            </a>
            <a
              href={buildWhatsAppUrl(
                info.cliente.telefone,
                `Olá ${info.cliente.nome}! Sou o entregador da ${info.loja.nomeLoja} levando o seu pedido ${info.numero}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center space-x-1.5 py-2.5 px-3 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Cliente</span>
            </a>
          </div>
        </div>

        {/* Itens para conferência */}
        <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-sm space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center space-x-1">
            <Package className="w-3.5 h-3.5 text-chocolate-700" />
            <span>Itens do Pedido ({info.itens.length})</span>
          </span>
          <div className="divide-y divide-stone-100">
            {info.itens.map((it, idx) => (
              <div key={idx} className="py-2 text-sm">
                <span className="font-bold text-chocolate-900">
                  {it.quantidade}x {it.nomeProduto}
                </span>{' '}
                <span className="text-xs text-stone-400">({it.unidade})</span>
                {it.observacao && (
                  <p className="text-xs text-amber-800 mt-0.5">Obs: {it.observacao}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Compartilhamento de GPS ao Vivo (Opcional) */}
        {!isFinished && (
          <div
            className={`p-4 rounded-2xl border shadow-sm space-y-2 ${
              sharingGps ? 'bg-purple-50 border-purple-300' : 'bg-white border-stone-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Radio className={`w-4 h-4 ${sharingGps ? 'text-purple-600 animate-pulse' : 'text-stone-400'}`} />
                <span className="text-xs font-extrabold text-chocolate-900">
                  Localização ao vivo para o cliente
                </span>
              </div>
              <button
                type="button"
                onClick={toggleGpsSharing}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                  sharingGps
                    ? 'bg-purple-600 hover:bg-purple-700 text-white'
                    : 'bg-purple-100 hover:bg-purple-200 text-purple-900'
                }`}
              >
                {sharingGps ? 'Parar GPS' : 'Ativar GPS'}
              </button>
            </div>
            <p className="text-[11px] text-stone-500">
              {gpsStatus || 'Ative ao sair com o pedido para o cliente acompanhar sua rota no mapa em tempo real.'}
            </p>
          </div>
        )}

        {/* Botões de Ação do Entregador */}
        {!isFinished && (
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-sm space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-stone-600 block">
                Observação da entrega (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Entregue na portaria / recebido por João..."
                value={obsEntrega}
                onChange={(e) => setObsEntrega(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={handleComplete}
                className="w-full py-4 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-extrabold text-base shadow-md flex items-center justify-center space-x-2 transition-all"
              >
                <CheckCircle2 className="w-6 h-6" />
                <span>{submitting ? 'Enviando...' : 'Confirmar Entrega Concluída'}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-stone-100">
              {!showIncidentForm ? (
                <button
                  type="button"
                  onClick={() => setShowIncidentForm(true)}
                  className="w-full py-3.5 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-200 font-extrabold text-sm flex items-center justify-center space-x-2 transition-colors"
                >
                  <AlertTriangle className="w-5 h-5" />
                  <span>Não consegui entregar / Reportar Imprevisto</span>
                </button>
              ) : (
                <form onSubmit={handleReportIncident} className="space-y-3 bg-rose-50/70 p-4 rounded-2xl border border-rose-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-rose-800 flex items-center space-x-1">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Avisar a Loja sobre Imprevisto</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowIncidentForm(false)}
                      className="text-xs font-semibold text-stone-500 hover:text-stone-800"
                    >
                      Cancelar
                    </button>
                  </div>

                  <p className="text-[11px] text-rose-800">
                    Este alerta vai <strong>direto para o painel da loja</strong> para a equipe resolver e orientar o cliente.
                  </p>

                  <div className="grid grid-cols-1 gap-1.5">
                    {MOTIVOS_OCORRENCIA.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMotivo(m)}
                        className={`text-left px-3 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                          motivo === m
                            ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-rose-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Detalhes adicionais para a loja (opcional)..."
                    value={obsOcorrencia}
                    onChange={(e) => setObsOcorrencia(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-rose-200 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />

                  <button
                    type="submit"
                    disabled={submitting || !motivo}
                    className="w-full py-3.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center space-x-2 shadow-sm"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Enviando Alerta...' : 'Enviar Alerta para a Loja'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Falar com a loja */}
        {info.loja.telefoneLoja && (
          <a
            href={buildWhatsAppUrl(
              info.loja.telefoneLoja,
              `Oi equipe ${info.loja.nomeLoja}, aqui é o entregador sobre o pedido ${info.numero}.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-2xl bg-white border border-stone-200 text-chocolate-800 font-bold text-xs flex items-center justify-center space-x-2 shadow-sm hover:bg-stone-50"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>Falar com a Loja no WhatsApp</span>
          </a>
        )}
      </main>
    </div>
  );
};
