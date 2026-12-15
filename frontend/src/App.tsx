import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { KanbanBoard } from './components/KanbanBoard.tsx';
import { ProductionList } from './components/ProductionList.tsx';
import { AnalyticalReport } from './components/AnalyticalReport.tsx';
import { ProductCatalog } from './components/ProductCatalog.tsx';
import { SettingsAndBot } from './components/SettingsAndBot.tsx';
import { OrderModal } from './components/OrderModal.tsx';
import { KitchenTicketModal } from './components/KitchenTicketModal.tsx';
import { NewOrderModal } from './components/NewOrderModal.tsx';
import { DeliveryDriverPage } from './components/DeliveryDriverPage.tsx';
import { OrderTrackingPage } from './components/OrderTrackingPage.tsx';
import {
  Order,
  OrderStatus,
  PaymentStatus,
  DashboardStats,
  StoreSettings,
  PublicBranding,
} from './types/index.ts';
import { api, buildWhatsAppUrl, formatCurrency, formatDateTime, setUnauthorizedHandler, WhatsAppStatus } from './services/api.ts';
import { audioAlert } from './services/audioAlert.ts';
import { Bot, X, WifiOff, QrCode, Image as ImageIcon, XCircle, PauseCircle, PlayCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';

export function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  const deliveryMatch = pathname.match(/^\/entrega\/([a-zA-Z0-9_-]+)\/?$/);
  if (deliveryMatch && deliveryMatch[1]) {
    return <DeliveryDriverPage token={deliveryMatch[1]} />;
  }
  const trackingMatch = pathname.match(/^\/acompanhar\/([a-zA-Z0-9_-]+)\/?$/);
  if (trackingMatch && trackingMatch[1]) {
    return <OrderTrackingPage token={trackingMatch[1]} />;
  }
  return <AdminApp />;
}

function AdminApp() {
  const [authStatus, setAuthStatus] = useState<'checking' | 'authenticated' | 'unauthenticated'>('checking');
  const [branding, setBranding] = useState<PublicBranding>({
    nomeLoja: 'Gestão de Delivery',
    subtituloLoja: 'Gestão de Pedidos & Atendimento WhatsApp',
    nomeAtendenteBot: 'Ana',
    percentualSinal: 50,
  });

  const [currentTab, setCurrentTab] = useState<string>('kanban');
  const [statsPeriodo, setStatsPeriodo] = useState<string>('todos');
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [whatsappStatus, setWhatsappStatus] = useState<WhatsAppStatus | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [ticketOrder, setTicketOrder] = useState<Order | null>(null);
  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);

  const [isConnectedSSE, setIsConnectedSSE] = useState(false);
  const [reportRefreshTick, setReportRefreshTick] = useState(0);
  const [botPauseBusy, setBotPauseBusy] = useState(false);
  const [pauseTick, setPauseTick] = useState(0);
  const [newOrderToast, setNewOrderToast] = useState<Order | null>(null);
  const [mediaToast, setMediaToast] = useState<{
    nome: string;
    telefone: string;
    tipoMidia: string;
    categoria?: string;
    valorIdentificado?: number | null;
    pedidoNumero?: string | null;
    destinatario?: string | null;
    dataHoraComprovante?: string | null;
    alertas?: string[];
    resumo?: string | null;
    legenda?: string | null;
  } | null>(null);
  const [cancelledToast, setCancelledToast] = useState<{
    id?: string;
    numero: string;
    clienteNome: string;
    motivo?: string | null;
    precisaEstorno?: boolean;
    valorDevolucao?: number;
  } | null>(null);
  const [humanCancelToast, setHumanCancelToast] = useState<{
    id: string;
    numero: string;
    status: string;
    clienteNome: string;
    telefone: string;
    motivo?: string | null;
  } | null>(null);
  const [incidentToast, setIncidentToast] = useState<{
    id: string;
    numero: string;
    clienteNome: string;
    entregadorNome: string;
    motivo: string;
    observacao?: string | null;
  } | null>(null);
  const [deliveredToast, setDeliveredToast] = useState<{
    numero: string;
    clienteNome: string;
    entregadorNome: string;
  } | null>(null);

  const nomeLoja = settings?.nomeLoja || branding.nomeLoja;
  const subtituloLoja = settings?.subtituloLoja || branding.subtituloLoja;
  const nomeAtendenteBot = settings?.nomeAtendenteBot || branding.nomeAtendenteBot;
  const percentualSinal = settings?.percentualSinal ?? branding.percentualSinal ?? 50;

  const botGloballyPaused = Boolean(
    settings?.botPausadoGlobal ||
      (settings?.botPausadoAte && new Date(settings.botPausadoAte).getTime() > Date.now() + pauseTick * 0)
  );

  useEffect(() => {
    if (!settings?.botPausadoAte) return;
    const msLeft = new Date(settings.botPausadoAte).getTime() - Date.now();
    if (msLeft <= 0) return;
    const timer = setTimeout(() => setPauseTick((t) => t + 1), Math.min(msLeft + 500, 60000));
    return () => clearTimeout(timer);
  }, [settings?.botPausadoAte, pauseTick]);

  useEffect(() => {
    document.title = `${nomeLoja} - Gestão de Pedidos`;
  }, [nomeLoja]);

  const loadData = useCallback(async () => {
    try {
      const [ordersData, statsData, settingsData] = await Promise.all([
        api.getOrders(),
        api.getStats(statsPeriodo),
        api.getSettings(),
      ]);
      setOrders(ordersData);
      setStats(statsData);
      setSettings(settingsData);
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    }
  }, [statsPeriodo]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthStatus('unauthenticated');
      setIsConnectedSSE(false);
    });

    api.getPublicBranding().then(setBranding).catch(() => {});

    api
      .getAuthMe()
      .then((res) => {
        setAuthStatus(res.authenticated ? 'authenticated' : 'unauthenticated');
      })
      .catch(() => setAuthStatus('unauthenticated'));
  }, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    loadData();
    const checkWhatsApp = () => {
      api.getWhatsAppStatus().then(setWhatsappStatus).catch(() => {});
    };
    checkWhatsApp();
    const waTimer = setInterval(checkWhatsApp, 60000);
    return () => clearInterval(waTimer);
  }, [authStatus, loadData]);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    let eventSource: EventSource | null = null;
    let hasConnectedOnce = false;

    const setupSSE = () => {
      try {
        eventSource = new EventSource('/api/events', { withCredentials: true });

        eventSource.addEventListener('CONNECTED', () => {
          setIsConnectedSSE(true);
          if (hasConnectedOnce) loadData();
          hasConnectedOnce = true;
        });

        eventSource.addEventListener('NEW_ORDER', (e) => {
          try {
            const newOrder: Order = JSON.parse(e.data);
            audioAlert.playNewOrderChime();
            setOrders((prev) => (prev.some((o) => o.id === newOrder.id) ? prev : [newOrder, ...prev]));
            setNewOrderToast(newOrder);
            setTimeout(() => setNewOrderToast(null), 8000);
            setReportRefreshTick((t) => t + 1);
            api.getStats(statsPeriodo).then(setStats).catch(() => {});
          } catch (err) {
            console.error('Erro ao processar NEW_ORDER via SSE:', err);
          }
        });

        eventSource.addEventListener('ORDER_UPDATED', (e) => {
          try {
            const updated: Order = JSON.parse(e.data);
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            setSelectedOrder((prev) => (prev && prev.id === updated.id ? updated : prev));
            setReportRefreshTick((t) => t + 1);
            api.getStats(statsPeriodo).then(setStats).catch(() => {});
          } catch (err) {
            console.error('Erro ao processar ORDER_UPDATED via SSE:', err);
          }
        });

        eventSource.addEventListener('ORDER_DELETED', (e) => {
          try {
            const { id } = JSON.parse(e.data);
            setOrders((prev) => prev.filter((o) => o.id !== id));
            setSelectedOrder((prev) => (prev && prev.id === id ? null : prev));
            setReportRefreshTick((t) => t + 1);
            api.getStats(statsPeriodo).then(setStats).catch(() => {});
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.addEventListener('WHATSAPP_MEDIA', (e) => {
          try {
            const info = JSON.parse(e.data);
            audioAlert.playNewOrderChime();
            setMediaToast(info);
            setTimeout(() => setMediaToast(null), 15000);
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.addEventListener('ORDER_CANCELLED_BOT', (e) => {
          try {
            const info = JSON.parse(e.data);
            audioAlert.playNewOrderChime();
            setCancelledToast(info);
            setTimeout(() => setCancelledToast(null), info?.precisaEstorno ? 20000 : 12000);
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.addEventListener('ORDER_CANCEL_HUMAN_REQUIRED', (e) => {
          try {
            const info = JSON.parse(e.data);
            audioAlert.playNewOrderChime();
            setHumanCancelToast(info);
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.addEventListener('DELIVERY_INCIDENT', (e) => {
          try {
            const info = JSON.parse(e.data);
            audioAlert.playNewOrderChime();
            setIncidentToast(info);
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.addEventListener('DELIVERY_COMPLETED', (e) => {
          try {
            const info = JSON.parse(e.data);
            audioAlert.playNewOrderChime();
            setDeliveredToast(info);
            setTimeout(() => setDeliveredToast(null), 10000);
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.addEventListener('BOT_GLOBAL_PAUSE_UPDATED', (e) => {
          try {
            const info = JSON.parse(e.data);
            setSettings((prev) =>
              prev
                ? {
                    ...prev,
                    botPausadoGlobal: Boolean(info.botPausadoGlobal),
                    botPausadoAte: info.botPausadoAte || null,
                    botPausadoAtivo: Boolean(info.botPausadoAtivo),
                  }
                : prev
            );
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.onerror = () => setIsConnectedSSE(false);
      } catch (err) {
        console.error('Erro ao conectar SSE:', err);
        setIsConnectedSSE(false);
      }
    };

    setupSSE();
    return () => {
      if (eventSource) eventSource.close();
    };
  }, [authStatus, loadData, statsPeriodo]);

  const handleLogout = async () => {
    await api.logout();
    setAuthStatus('unauthenticated');
    setOrders([]);
    setStats(null);
    setSettings(null);
    setSelectedOrder(null);
    setIsConnectedSSE(false);
  };

  if (authStatus === 'checking') {
    return (
      <div className="min-h-screen bg-offwhite flex items-center justify-center">
        <p className="text-sm font-medium text-stone-500">Verificando sessão...</p>
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return <LoginScreen branding={branding} onLoginSuccess={() => setAuthStatus('authenticated')} />;
  }

  const handleUpdateStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const updated = await api.updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setSelectedOrder((prev) => (prev && prev.id === orderId ? updated : prev));
      api.getStats(statsPeriodo).then(setStats).catch(() => {});
    } catch (err) {
      console.error(err);
      alert('Erro ao atualizar status');
    }
  };

  const handleUpdatePayment = async (
    orderId: string,
    statusPagamento: PaymentStatus,
    formaPagamento?: string
  ) => {
    try {
      const updated = await api.updatePaymentStatus(orderId, statusPagamento, formaPagamento);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setSelectedOrder((prev) => (prev && prev.id === orderId ? updated : prev));
      api.getStats(statsPeriodo).then(setStats).catch(() => {});
    } catch (err) {
      console.error(err);
      alert('Erro ao atualizar pagamento');
    }
  };

  const handleUpdateOrder = async (orderId: string, data: any) => {
    try {
      const updated = await api.updateOrder(orderId, data);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setSelectedOrder((prev) => (prev && prev.id === orderId ? updated : prev));
      api.getStats(statsPeriodo).then(setStats).catch(() => {});
    } catch (err: any) {
      console.error(err);
      alert(err?.message || 'Erro ao salvar alterações do pedido');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await api.deleteOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedOrder(null);
      api.getStats(statsPeriodo).then(setStats).catch(() => {});
    } catch (err) {
      console.error(err);
      alert('Erro ao excluir pedido');
    }
  };

  const handleToggleGlobalBotPause = async (pausado: boolean, minutos?: number) => {
    try {
      setBotPauseBusy(true);
      const updated = await api.toggleGlobalBotPause(pausado, minutos);
      setSettings(updated);
    } catch (err) {
      console.error(err);
      alert('Erro ao alterar pausa global do bot');
    } finally {
      setBotPauseBusy(false);
    }
  };

  const newQuotesCount = orders.filter((o) => o.status === 'NOVO_ORCAMENTO').length;
  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'CONCLUIDO' && o.status !== 'CANCELADO'
  ).length;

  return (
    <div className="min-h-screen bg-offwhite text-slate-900 flex flex-col">
      <Navbar
        nomeLoja={nomeLoja}
        subtituloLoja={subtituloLoja}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenNewOrder={() => setIsNewOrderOpen(true)}
        activeOrdersCount={activeOrdersCount}
        newQuotesCount={newQuotesCount}
        isConnectedSSE={isConnectedSSE}
        whatsappStatus={whatsappStatus}
        botGloballyPaused={botGloballyPaused}
        botPauseBusy={botPauseBusy}
        onToggleGlobalBotPause={handleToggleGlobalBotPause}
        onLogout={handleLogout}
      />

      {botGloballyPaused && (
        <div className="bg-amber-500 text-amber-950 px-4 py-2.5 shadow-sm no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-2 font-bold">
              <PauseCircle className="w-4 h-4 shrink-0" />
              <span>
                Bot WhatsApp PAUSADO para todos os clientes
                {settings?.botPausadoAte
                  ? ` até ${formatDateTime(settings.botPausadoAte)}`
                  : ' (pausa manual indefinida)'}
                . Mensagens recebidas não serão respondidas automaticamente até retomar.
              </span>
            </div>
            <button
              type="button"
              disabled={botPauseBusy}
              onClick={() => handleToggleGlobalBotPause(false)}
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-amber-950 text-white font-bold hover:bg-chocolate-900 transition-colors"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Retomar Bot Agora</span>
            </button>
          </div>
        </div>
      )}

      {whatsappStatus && whatsappStatus.configured && !whatsappStatus.connected && (
        <div className="bg-rose-600 text-white px-4 py-2.5 shadow-sm no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-2 font-semibold">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                Atenção: o WhatsApp do robô ({whatsappStatus.instance}) está desconectado ({whatsappStatus.state}). Os clientes não receberão respostas automáticas até reconectar.
              </span>
            </div>
            <a
              href="/api/configuracoes/qrcode"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-white text-rose-700 font-bold hover:bg-rose-50 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Reconectar via QR Code</span>
            </a>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {currentTab === 'dashboard' && (
          <Dashboard
            nomeLoja={nomeLoja}
            nomeAtendenteBot={nomeAtendenteBot}
            percentualSinal={percentualSinal}
            stats={stats}
            periodo={statsPeriodo}
            onChangePeriodo={setStatsPeriodo}
            onSelectOrder={(order) => setSelectedOrder(order)}
            onGoToKanban={() => setCurrentTab('kanban')}
          />
        )}

        {currentTab === 'kanban' && (
          <KanbanBoard
            orders={orders}
            nomeLoja={nomeLoja}
            chavePix={settings?.chavePix || ''}
            percentualSinal={percentualSinal}
            onOpenDetails={(order) => setSelectedOrder(order)}
            onOpenTicket={(order) => setTicketOrder(order)}
            onUpdateStatus={handleUpdateStatus}
          />
        )}

        {currentTab === 'cozinha' && <ProductionList />}

        {currentTab === 'relatorios' && (
          <AnalyticalReport
            nomeLoja={nomeLoja}
            percentualSinal={percentualSinal}
            refreshTrigger={reportRefreshTick}
            onSelectOrder={(order) => setSelectedOrder(order)}
          />
        )}

        {currentTab === 'catalogo' && (
          <ProductCatalog
            botGloballyPaused={botGloballyPaused}
            botPauseBusy={botPauseBusy}
            botPausedUntil={settings?.botPausadoAte || null}
            onToggleGlobalBotPause={handleToggleGlobalBotPause}
          />
        )}

        {currentTab === 'configuracoes' && (
          <SettingsAndBot
            settings={settings}
            whatsappStatus={whatsappStatus}
            botGloballyPaused={botGloballyPaused}
            botPauseBusy={botPauseBusy}
            onToggleGlobalBotPause={handleToggleGlobalBotPause}
            onSettingsSaved={(newSettings) => {
              setSettings(newSettings);
              setBranding({
                nomeLoja: newSettings.nomeLoja,
                subtituloLoja: newSettings.subtituloLoja,
                nomeAtendenteBot: newSettings.nomeAtendenteBot,
                percentualSinal: newSettings.percentualSinal,
              });
            }}
          />
        )}
      </main>

      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          nomeLoja={nomeLoja}
          chavePix={settings?.chavePix || ''}
          percentualSinal={percentualSinal}
          onClose={() => setSelectedOrder(null)}
          onUpdateStatus={handleUpdateStatus}
          onUpdatePayment={handleUpdatePayment}
          onUpdateOrder={handleUpdateOrder}
          onOrderMutated={(updated) => {
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            setSelectedOrder(updated);
            api.getStats(statsPeriodo).then(setStats).catch(() => {});
          }}
          onDeleteOrder={handleDeleteOrder}
          onOpenTicket={(ord) => {
            setSelectedOrder(null);
            setTicketOrder(ord);
          }}
        />
      )}

      {ticketOrder && (
        <KitchenTicketModal
          order={ticketOrder}
          nomeLoja={nomeLoja}
          percentualSinal={percentualSinal}
          onClose={() => setTicketOrder(null)}
        />
      )}

      {isNewOrderOpen && (
        <NewOrderModal
          isOpen={isNewOrderOpen}
          onClose={() => setIsNewOrderOpen(false)}
          onOrderCreated={loadData}
          defaultDeliveryFee={settings?.taxaEntregaPadrao ?? 12.0}
          percentualSinal={percentualSinal}
          taxasPorBairro={settings?.taxasPorBairroParsed || []}
        />
      )}

      {newOrderToast && (
        <div className="fixed bottom-6 right-6 z-50 no-print">
          <div className="bg-chocolate-900 text-white p-4 rounded-2xl shadow-2xl border-2 border-caramel-500 max-w-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-caramel-400">
                  Novo Pedido Recebido!
                </span>
                <button onClick={() => setNewOrderToast(null)} className="text-stone-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-extrabold text-sm mt-0.5">
                {newOrderToast.numero} - {newOrderToast.cliente.nome}
              </p>
              <p className="text-xs text-stone-300 mt-1 line-clamp-1">
                {newOrderToast.itens.map((it) => `${it.quantidade}x ${it.nomeProduto}`).join(', ')}
              </p>
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-caramel-300">
                  Total: R$ {newOrderToast.total.toFixed(2)}
                </span>
                <button
                  onClick={() => {
                    setSelectedOrder(newOrderToast);
                    setNewOrderToast(null);
                  }}
                  className="px-2.5 py-1 bg-caramel-600 hover:bg-caramel-700 text-white text-[11px] font-bold rounded-lg transition-colors"
                >
                  Ver Pedido
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {incidentToast && (
        <div className="fixed top-20 left-6 z-50 no-print">
          <div className="bg-rose-900 text-white p-4 rounded-2xl shadow-2xl border-2 border-rose-400 max-w-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-200">
                  Ocorrência na Entrega!
                </span>
                <button onClick={() => setIncidentToast(null)} className="text-rose-300 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-extrabold text-sm mt-0.5">
                {incidentToast.numero} - {incidentToast.clienteNome}
              </p>
              <p className="text-xs text-rose-100 mt-0.5 font-semibold">
                {incidentToast.entregadorNome}: {incidentToast.motivo}
              </p>
              {incidentToast.observacao && (
                <p className="text-[11px] text-rose-200 mt-0.5">{incidentToast.observacao}</p>
              )}
              <button
                onClick={() => {
                  const found = orders.find((o) => o.id === incidentToast.id);
                  if (found) setSelectedOrder(found);
                  setIncidentToast(null);
                }}
                className="mt-2.5 px-3 py-1 bg-white text-rose-900 text-[11px] font-extrabold rounded-lg hover:bg-rose-50"
              >
                Abrir Pedido e Decidir Ação
              </button>
            </div>
          </div>
        </div>
      )}

      {deliveredToast && (
        <div className="fixed bottom-24 right-6 z-50 no-print">
          <div className="bg-emerald-900 text-white p-4 rounded-2xl shadow-2xl border-2 border-emerald-400 max-w-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  Entrega Concluída!
                </span>
                <button onClick={() => setDeliveredToast(null)} className="text-emerald-300 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-bold text-sm mt-0.5">
                {deliveredToast.numero} - {deliveredToast.clienteNome}
              </p>
              <p className="text-xs text-emerald-100 mt-0.5">
                Confirmada por {deliveredToast.entregadorNome}. Cliente avisado no WhatsApp!
              </p>
            </div>
          </div>
        </div>
      )}

      {cancelledToast && (
        <div className="fixed top-20 right-6 z-50 no-print">
          <div
            className={`text-white p-4 rounded-2xl shadow-2xl border-2 max-w-sm flex items-start space-x-3 ${
              cancelledToast.precisaEstorno
                ? 'bg-orange-900 border-orange-400'
                : 'bg-rose-900 border-rose-400'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${
                cancelledToast.precisaEstorno ? 'bg-orange-600' : 'bg-rose-600'
              }`}
            >
              <XCircle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    cancelledToast.precisaEstorno ? 'text-orange-200' : 'text-rose-200'
                  }`}
                >
                  {cancelledToast.precisaEstorno
                    ? 'Cancelado — Requer Devolução!'
                    : 'Pedido Cancelado pelo Cliente'}
                </span>
                <button onClick={() => setCancelledToast(null)} className="text-white/70 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-bold text-sm mt-0.5">
                {cancelledToast.numero} - {cancelledToast.clienteNome}
              </p>
              <p className="text-xs text-white/90 mt-0.5">
                Cancelado via WhatsApp Bot{cancelledToast.motivo ? ` (${cancelledToast.motivo})` : ''}.
              </p>
              {cancelledToast.precisaEstorno && (
                <p className="text-xs font-extrabold text-orange-200 mt-1">
                  Devolver: {formatCurrency(cancelledToast.valorDevolucao || 0)} (enviado à fila de Devolução).
                </p>
              )}
              {cancelledToast.id && (
                <button
                  onClick={() => {
                    const found = orders.find((o) => o.id === cancelledToast.id);
                    if (found) setSelectedOrder(found);
                    setCancelledToast(null);
                  }}
                  className="mt-2 px-2.5 py-1 bg-white text-stone-900 text-[11px] font-extrabold rounded-lg hover:bg-stone-100"
                >
                  Abrir Pedido
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {humanCancelToast && (
        <div className="fixed top-44 right-6 z-50 no-print">
          <div className="bg-amber-950 text-white p-4 rounded-2xl shadow-2xl border-2 border-amber-400 max-w-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  Cancelamento em Produção — Ação Humana!
                </span>
                <button onClick={() => setHumanCancelToast(null)} className="text-amber-300 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-extrabold text-sm mt-0.5">
                {humanCancelToast.numero} - {humanCancelToast.clienteNome}
              </p>
              <p className="text-xs text-amber-100 mt-0.5">
                Cliente pediu cancelamento de pedido já em{' '}
                <strong>{humanCancelToast.status === 'EM_PRODUCAO' ? 'Produção' : 'Entrega'}</strong>.
                {humanCancelToast.motivo ? ` Motivo: ${humanCancelToast.motivo}.` : ''} Bot pausado por 30 min.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    const found = orders.find((o) => o.id === humanCancelToast.id);
                    if (found) setSelectedOrder(found);
                    setHumanCancelToast(null);
                  }}
                  className="px-2.5 py-1 bg-white text-amber-950 text-[11px] font-extrabold rounded-lg hover:bg-amber-50"
                >
                  Abrir Pedido
                </button>
                <a
                  href={buildWhatsAppUrl(
                    humanCancelToast.telefone,
                    `Olá, ${humanCancelToast.clienteNome}! Aqui é a equipe da *${nomeLoja}* sobre a solicitação de cancelamento do pedido *${humanCancelToast.numero}*.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 bg-emerald-600 text-white text-[11px] font-bold rounded-lg hover:bg-emerald-700"
                >
                  Falar no WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {mediaToast && (
        <div className="fixed bottom-6 left-6 z-50 no-print">
          <div
            className={`text-white p-4 rounded-2xl shadow-2xl border-2 max-w-sm flex items-start space-x-3 ${
              mediaToast.categoria === 'COMPROVANTE_ALERTA'
                ? 'bg-amber-900 border-amber-400'
                : mediaToast.categoria === 'FOTO_REFERENCIA'
                ? 'bg-purple-900 border-purple-400'
                : 'bg-emerald-900 border-emerald-400'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${
                mediaToast.categoria === 'COMPROVANTE_ALERTA'
                  ? 'bg-amber-600'
                  : mediaToast.categoria === 'FOTO_REFERENCIA'
                  ? 'bg-purple-600'
                  : 'bg-emerald-600'
              }`}
            >
              {mediaToast.categoria === 'COMPROVANTE_ALERTA' ? (
                <AlertTriangle className="w-5 h-5" />
              ) : mediaToast.categoria === 'COMPROVANTE_VALIDO' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <ImageIcon className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    mediaToast.categoria === 'COMPROVANTE_ALERTA'
                      ? 'text-amber-200'
                      : mediaToast.categoria === 'FOTO_REFERENCIA'
                      ? 'text-purple-200'
                      : 'text-emerald-300'
                  }`}
                >
                  {mediaToast.categoria === 'COMPROVANTE_ALERTA'
                    ? 'Comprovante com Divergência!'
                    : mediaToast.categoria === 'COMPROVANTE_VALIDO'
                    ? 'Comprovante Validado pela IA'
                    : mediaToast.categoria === 'FOTO_REFERENCIA'
                    ? 'Foto de Referência de Produto'
                    : 'Mídia / Comprovante no WhatsApp'}
                </span>
                <button onClick={() => setMediaToast(null)} className="text-white/70 hover:text-white shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="font-bold text-sm mt-0.5 truncate">
                {mediaToast.nome}
                {mediaToast.pedidoNumero ? ` • ${mediaToast.pedidoNumero}` : ''}
              </p>

              {mediaToast.valorIdentificado !== undefined && mediaToast.valorIdentificado !== null && (
                <p className="text-xs font-extrabold text-white mt-1">
                  Valor identificado: {formatCurrency(mediaToast.valorIdentificado)}
                  {mediaToast.destinatario ? ` (${mediaToast.destinatario})` : ''}
                </p>
              )}

              {Array.isArray(mediaToast.alertas) && mediaToast.alertas.length > 0 && (
                <div className="mt-1.5 space-y-1 bg-black/25 p-2 rounded-lg text-[11px] text-amber-100">
                  {mediaToast.alertas.map((al, idx) => (
                    <p key={idx}>• {al}</p>
                  ))}
                </div>
              )}

              {mediaToast.resumo && (
                <p className="text-xs text-white/90 mt-1 leading-snug">{mediaToast.resumo}</p>
              )}

              {!mediaToast.resumo && !(Array.isArray(mediaToast.alertas) && mediaToast.alertas.length > 0) && (
                <p className="text-xs text-white/85 mt-0.5">
                  Enviou um(a) {mediaToast.tipoMidia}. Verifique no WhatsApp da loja.
                </p>
              )}

              {mediaToast.telefone && (
                <a
                  href={buildWhatsAppUrl(mediaToast.telefone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-2 px-2.5 py-1 bg-white text-stone-900 text-[11px] font-bold rounded-lg hover:bg-stone-100"
                >
                  Abrir Conversa
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default App;
