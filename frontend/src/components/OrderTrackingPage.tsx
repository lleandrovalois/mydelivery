import React, { useEffect, useState, useCallback } from 'react';
import {
  Store,
  Sparkles,
  CheckCircle2,
  ChefHat,
  Truck,
  Package,
  MapPin,
  Clock,
  MessageCircle,
  Radio,
  XCircle,
  Copy,
  Check,
  Navigation,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { OrderStatus, PublicTrackingInfo } from '../types/index.ts';
import { api, buildWhatsAppUrl, formatCurrency, formatDateTime } from '../services/api.ts';

interface OrderTrackingPageProps {
  token: string;
}

const STEP_INDEX: Record<OrderStatus, number> = {
  NOVO_ORCAMENTO: 0,
  CONFIRMADO: 1,
  EM_PRODUCAO: 2,
  PRONTO_ENTREGA: 3,
  CONCLUIDO: 4,
  AGUARDANDO_ESTORNO: -2,
  CANCELADO: -1,
};

export const OrderTrackingPage: React.FC<OrderTrackingPageProps> = ({ token }) => {
  const [info, setInfo] = useState<PublicTrackingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [copiedPix, setCopiedPix] = useState(false);

  const loadTracking = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const data = await api.getPublicTracking(token);
      setInfo(data);
      setError(null);
    } catch (err: any) {
      if (!silent) setError(err?.message || 'Não foi possível encontrar este pedido.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadTracking(false);

    let es: EventSource | null = null;
    try {
      es = new EventSource(`/api/acompanhar/${encodeURIComponent(token)}/stream`);
      es.addEventListener('CONNECTED', () => setLiveConnected(true));
      es.addEventListener('TRACKING_UPDATED', (e) => {
        try {
          const updated: PublicTrackingInfo = JSON.parse(e.data);
          setInfo(updated);
        } catch {}
      });
      es.onerror = () => setLiveConnected(false);
    } catch {
      setLiveConnected(false);
    }

    const fallbackPoll = setInterval(() => loadTracking(true), 25000);
    return () => {
      if (es) es.close();
      clearInterval(fallbackPoll);
    };
  }, [token, loadTracking]);

  useEffect(() => {
    if (info) {
      document.title = `Pedido ${info.numero} - ${info.loja.nomeLoja}`;
    }
  }, [info]);

  if (loading) {
    return (
      <div className="min-h-screen bg-offwhite flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 shadow-md text-center space-y-3 max-w-sm w-full border border-warmborder">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-caramel-600 mx-auto" />
          <p className="text-sm font-semibold text-stone-600">Carregando acompanhamento...</p>
        </div>
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="min-h-screen bg-offwhite flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 shadow-lg border border-rose-200 text-center space-y-3 max-w-sm w-full">
          <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-lg font-extrabold text-stone-900">Link não encontrado</h1>
          <p className="text-sm text-stone-600">{error || 'Não localizamos um pedido com este link.'}</p>
        </div>
      </div>
    );
  }

  const currentIdx = STEP_INDEX[info.status] ?? 0;
  const isDelivery = info.tipoEntrega === 'ENTREGA';

  const steps = [
    {
      label: 'Pedido Recebido',
      desc: 'Orçamento registrado no sistema',
      icon: Sparkles,
    },
    {
      label: 'Confirmado',
      desc: 'Agendado na nossa fila',
      icon: CheckCircle2,
    },
    {
      label: 'Em Produção',
      desc: 'Preparando com todo carinho',
      icon: ChefHat,
    },
    {
      label: isDelivery ? 'Saiu para Entrega' : 'Pronto para Retirada',
      desc: isDelivery
        ? info.entregadorPrimeiroNome
          ? `A caminho com ${info.entregadorPrimeiroNome}`
          : 'A caminho do seu endereço'
        : 'Te esperando no balcão',
      icon: isDelivery ? Truck : Store,
    },
    {
      label: 'Concluído',
      desc: info.entregueEm ? `Finalizado em ${formatDateTime(info.entregueEm)}` : 'Pedido entregue',
      icon: CheckCircle2,
    },
  ];

  const loc = info.localizacaoEntregador;
  const osmEmbedUrl = loc
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${loc.lng - 0.008}%2C${loc.lat - 0.006}%2C${loc.lng + 0.008}%2C${loc.lat + 0.006}&layer=mapnik&marker=${loc.lat}%2C${loc.lng}`
    : null;

  const handleCopyPix = () => {
    if (!info.loja.chavePix) return;
    navigator.clipboard.writeText(info.loja.chavePix);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2500);
  };

  return (
    <div className="min-h-screen bg-offwhite pb-12">
      {/* Cabeçalho */}
      <header className="bg-gradient-to-r from-chocolate-900 via-chocolate-800 to-caramel-800 text-white px-4 py-6 shadow-md">
        <div className="max-w-lg mx-auto flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center space-x-1.5 text-caramel-200 text-xs font-bold uppercase tracking-wider">
              <Store className="w-3.5 h-3.5" />
              <span>{info.loja.nomeLoja}</span>
            </div>
            <h1 className="text-2xl font-extrabold mt-1">Pedido {info.numero}</h1>
            <p className="text-xs text-stone-200 mt-0.5">
              Olá, <strong>{info.clientePrimeiroNome}</strong>! Acompanhe o andamento em tempo real.
            </p>
          </div>
          <div className="flex flex-col items-end space-y-1.5 shrink-0">
            <span
              className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                liveConnected ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-400/40' : 'bg-white/15 text-stone-200'
              }`}
            >
              <Radio className={`w-3 h-3 ${liveConnected ? 'animate-pulse text-emerald-300' : ''}`} />
              <span>{liveConnected ? 'Ao Vivo' : 'Atualizando'}</span>
            </span>
            <button
              type="button"
              onClick={() => loadTracking(false)}
              className="inline-flex items-center space-x-1 text-[11px] text-caramel-200 hover:text-white"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Atualizar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 -mt-3 space-y-4">
        {/* Cancelado / Aguardando Devolução */}
        {info.status === 'AGUARDANDO_ESTORNO' ? (
          <div className="bg-white rounded-3xl p-6 border-2 border-orange-300 shadow-sm text-center space-y-2">
            <RotateCcw className="w-12 h-12 text-orange-500 mx-auto" />
            <h2 className="text-lg font-extrabold text-orange-900">Cancelado — Devolução em Andamento</h2>
            <p className="text-xs text-stone-600">
              Seu pedido foi cancelado e está na nossa fila para devolução do valor pago de{' '}
              <strong className="text-orange-800">{formatCurrency(info.valorDevolucao || 0)}</strong>.
            </p>
            <p className="text-[11px] font-semibold text-orange-700">
              {info.temChavePixEstorno
                ? 'Sua chave Pix já foi registrada. Você receberá uma mensagem assim que o estorno for concluído!'
                : 'Se ainda não enviou sua chave Pix, fale conosco no WhatsApp abaixo para agilizar a devolução.'}
            </p>
          </div>
        ) : info.status === 'CANCELADO' ? (
          <div className="bg-white rounded-3xl p-6 border-2 border-rose-300 shadow-sm text-center space-y-2">
            <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
            <h2 className="text-lg font-extrabold text-rose-900">Pedido Cancelado</h2>
            {info.statusPagamento === 'ESTORNADO' ? (
              <p className="text-xs text-teal-800 font-semibold bg-teal-50 border border-teal-200 rounded-xl p-2.5">
                Devolução de {formatCurrency(info.valorDevolucao || 0)} concluída
                {info.estornadoEm ? ` em ${formatDateTime(info.estornadoEm)}` : ''}.
              </p>
            ) : (
              <p className="text-xs text-stone-600">
                Este pedido foi cancelado. Se precisar refazer ou tirar alguma dúvida, fale com a loja abaixo.
              </p>
            )}
          </div>
        ) : (
          /* Linha do Tempo (Stepper) */
          <div className="bg-white rounded-3xl p-5 border border-warmborder shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-extrabold uppercase tracking-wider text-stone-400">
                Status do Pedido
              </span>
              <span className="text-xs font-bold text-chocolate-800 flex items-center">
                <Clock className="w-3.5 h-3.5 mr-1 text-caramel-600" />
                Previsão: {formatDateTime(info.dataHoraEntrega)}
              </span>
            </div>

            <div className="space-y-4">
              {steps.map((step, idx) => {
                const Icon = step.icon;
                const isDone = idx < currentIdx || (idx === 4 && currentIdx === 4);
                const isCurrent = idx === currentIdx && currentIdx < 4;

                return (
                  <div key={step.label} className="flex items-start space-x-3 relative">
                    {idx < steps.length - 1 && (
                      <div
                        className={`absolute left-4 top-8 w-0.5 h-7 ${
                          idx < currentIdx ? 'bg-emerald-500' : 'bg-stone-200'
                        }`}
                      />
                    )}
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 ${
                        isDone
                          ? 'bg-emerald-500 text-white'
                          : isCurrent
                          ? 'bg-caramel-600 text-white ring-4 ring-caramel-200 animate-pulse'
                          : 'bg-stone-100 text-stone-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="pt-0.5">
                      <p
                        className={`text-sm font-extrabold leading-tight ${
                          isDone || isCurrent ? 'text-chocolate-900' : 'text-stone-400'
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className={`text-xs mt-0.5 ${isCurrent ? 'text-caramel-700 font-semibold' : 'text-stone-500'}`}>
                        {step.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Mapa ao Vivo do Entregador (quando em rota e GPS compartilhado) */}
        {info.status === 'PRONTO_ENTREGA' && isDelivery && (
          <div className="bg-white rounded-3xl p-5 border-2 border-purple-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-chocolate-900">
                    {info.entregadorPrimeiroNome
                      ? `${info.entregadorPrimeiroNome} está a caminho!`
                      : 'Seu pedido saiu para entrega!'}
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    {loc?.updatedAt
                      ? `Localização atualizada em ${formatDateTime(loc.updatedAt)}`
                      : 'Aguardando sinal de GPS do entregador...'}
                  </p>
                </div>
              </div>
            </div>

            {osmEmbedUrl && loc && (
              <div className="space-y-2">
                <div className="rounded-2xl overflow-hidden border border-purple-200 h-56 bg-stone-100">
                  <iframe
                    title="Localização do entregador"
                    src={osmEmbedUrl}
                    className="w-full h-full border-0"
                    loading="lazy"
                  />
                </div>
                <a
                  href={`https://www.google.com/maps?q=${loc.lat},${loc.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1.5 text-xs font-bold text-purple-700 hover:underline"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Abrir posição no Google Maps</span>
                </a>
              </div>
            )}
          </div>
        )}

        {/* Status do Pagamento */}
        <div className="bg-white rounded-3xl p-5 border border-warmborder shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-stone-400">
              Pagamento ({info.formaPagamento})
            </span>
            <span
              className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${
                info.statusPagamento === 'PAGO_INTEGRAL'
                  ? 'bg-emerald-100 text-emerald-800'
                  : info.statusPagamento === 'SINAL_PAGO'
                  ? 'bg-blue-100 text-blue-800'
                  : info.statusPagamento === 'ESTORNO_PENDENTE'
                  ? 'bg-orange-100 text-orange-800'
                  : info.statusPagamento === 'ESTORNADO'
                  ? 'bg-teal-100 text-teal-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {info.statusPagamento === 'PAGO_INTEGRAL'
                ? '100% Quitado'
                : info.statusPagamento === 'SINAL_PAGO'
                ? `Sinal ${info.loja.percentualSinal}% Confirmado`
                : info.statusPagamento === 'ESTORNO_PENDENTE'
                ? 'Devolução Pendente'
                : info.statusPagamento === 'ESTORNADO'
                ? 'Valor Estornado'
                : 'Aguardando Sinal'}
            </span>
          </div>

          <div className="text-xs space-y-1 text-stone-600">
            <div className="flex justify-between">
              <span>Total do pedido:</span>
              <span className="font-extrabold text-sm text-chocolate-900">{formatCurrency(info.total)}</span>
            </div>
            {info.statusPagamento === 'SINAL_PAGO' && (
              <div className="flex justify-between text-blue-800 font-semibold">
                <span>Saldo restante na entrega:</span>
                <span>{formatCurrency(Math.max(0, info.total - info.valorSinal))}</span>
              </div>
            )}
            {info.statusPagamento === 'PENDENTE' && info.valorSinal > 0 && (
              <div className="flex justify-between text-amber-800 font-semibold">
                <span>Sinal ({info.loja.percentualSinal}%):</span>
                <span>{formatCurrency(info.valorSinal)}</span>
              </div>
            )}
          </div>

          {info.statusPagamento === 'PENDENTE' &&
            info.loja.chavePix &&
            info.status !== 'CANCELADO' &&
            info.status !== 'AGUARDANDO_ESTORNO' && (
            <div className="bg-amber-50 border border-amber-200 p-3 rounded-2xl flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase text-amber-800 block">Chave Pix da Loja</span>
                <span className="text-xs font-mono font-bold text-amber-950 truncate block">{info.loja.chavePix}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyPix}
                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-amber-950 text-xs font-bold shrink-0"
              >
                {copiedPix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPix ? 'Copiada!' : 'Copiar'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Endereço e Itens */}
        <div className="bg-white rounded-3xl p-5 border border-warmborder shadow-sm space-y-4">
          {isDelivery && info.enderecoEntrega && (
            <div className="pb-3 border-b border-stone-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center space-x-1 mb-1">
                <MapPin className="w-3.5 h-3.5 text-caramel-600" />
                <span>Endereço de Entrega</span>
              </span>
              <p className="text-xs font-semibold text-stone-700">{info.enderecoEntrega}</p>
            </div>
          )}

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center space-x-1 mb-2">
              <Package className="w-3.5 h-3.5 text-chocolate-700" />
              <span>Itens do Pedido</span>
            </span>
            <div className="divide-y divide-stone-100 text-xs">
              {info.itens.map((it, idx) => (
                <div key={idx} className="py-2 flex justify-between gap-2">
                  <span className="font-semibold text-chocolate-900">
                    {it.quantidade}x {it.nomeProduto}{' '}
                    <span className="text-stone-400 font-normal">({it.unidade})</span>
                  </span>
                  <span className="font-bold text-stone-700 shrink-0">{formatCurrency(it.subtotal)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Botão WhatsApp Loja */}
        {info.loja.telefoneLoja && (
          <a
            href={buildWhatsAppUrl(
              info.loja.telefoneLoja,
              `Olá! Gostaria de falar sobre o meu pedido ${info.numero}.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center space-x-2 shadow-md transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Falar com {info.loja.nomeLoja} no WhatsApp</span>
          </a>
        )}
      </main>
    </div>
  );
};
