import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { KanbanBoard } from './components/KanbanBoard.tsx';
import { ProductionList } from './components/ProductionList.tsx';
import { ProductCatalog } from './components/ProductCatalog.tsx';
import { SettingsAndBot } from './components/SettingsAndBot.tsx';
import { OrderModal } from './components/OrderModal.tsx';
import { KitchenTicketModal } from './components/KitchenTicketModal.tsx';
import { NewOrderModal } from './components/NewOrderModal.tsx';
import { Order, OrderStatus, PaymentStatus, DashboardStats, StoreSettings } from './types/index.ts';
import { api } from './services/api.ts';
import { audioAlert } from './services/audioAlert.ts';
import { Bot, Bell, X, CheckCircle2 } from 'lucide-react';

export function App() {
  const [currentTab, setCurrentTab] = useState<string>('kanban');
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  // Modais
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [ticketOrder, setTicketOrder] = useState<Order | null>(null);
  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);

  // SSE e Notificações em Tempo Real
  const [isConnectedSSE, setIsConnectedSSE] = useState(false);
  const [newOrderToast, setNewOrderToast] = useState<Order | null>(null);

  // Carregar dados iniciais
  const loadData = async () => {
    try {
      const [ordersData, statsData, settingsData] = await Promise.all([
        api.getOrders(),
        api.getStats(),
        api.getSettings(),
      ]);
      setOrders(ordersData);
      setStats(statsData);
      setSettings(settingsData);
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Conexão SSE para Real-Time
  useEffect(() => {
    let eventSource: EventSource | null = null;

    const setupSSE = () => {
      try {
        eventSource = new EventSource('/api/events');

        eventSource.addEventListener('CONNECTED', () => {
          setIsConnectedSSE(true);
        });

        eventSource.addEventListener('NEW_ORDER', (e) => {
          try {
            const newOrder: Order = JSON.parse(e.data);

            // Alerta sonoro suave (Web Audio API)
            audioAlert.playNewOrderChime();

            // Atualiza estado de pedidos
            setOrders((prev) => {
              if (prev.some((o) => o.id === newOrder.id)) return prev;
              return [newOrder, ...prev];
            });

            // Dispara Toast visual
            setNewOrderToast(newOrder);
            setTimeout(() => setNewOrderToast(null), 8000);

            // Atualiza stats
            api.getStats().then(setStats).catch(() => {});
          } catch (err) {
            console.error('Erro ao processar NEW_ORDER via SSE:', err);
          }
        });

        eventSource.addEventListener('ORDER_UPDATED', (e) => {
          try {
            const updated: Order = JSON.parse(e.data);
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            if (selectedOrder?.id === updated.id) {
              setSelectedOrder(updated);
            }
            api.getStats().then(setStats).catch(() => {});
          } catch (err) {
            console.error('Erro ao processar ORDER_UPDATED via SSE:', err);
          }
        });

        eventSource.addEventListener('ORDER_DELETED', (e) => {
          try {
            const { id } = JSON.parse(e.data);
            setOrders((prev) => prev.filter((o) => o.id !== id));
            api.getStats().then(setStats).catch(() => {});
          } catch (err) {
            console.error(err);
          }
        });

        eventSource.onerror = () => {
          setIsConnectedSSE(false);
        };
      } catch (err) {
        console.error('Erro ao conectar SSE:', err);
        setIsConnectedSSE(false);
      }
    };

    setupSSE();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, []);

  // Handlers de Ações
  const handleUpdateStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const updated = await api.updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(updated);
      }
      api.getStats().then(setStats).catch(() => {});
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
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(updated);
      }
      api.getStats().then(setStats).catch(() => {});
    } catch (err) {
      console.error(err);
      alert('Erro ao atualizar pagamento');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await api.deleteOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedOrder(null);
      api.getStats().then(setStats).catch(() => {});
    } catch (err) {
      console.error(err);
      alert('Erro ao excluir pedido');
    }
  };

  const newQuotesCount = orders.filter((o) => o.status === 'NOVO_ORCAMENTO').length;
  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'CONCLUIDO' && o.status !== 'CANCELADO'
  ).length;

  return (
    <div className="min-h-screen bg-offwhite text-slate-900 flex flex-col">
      {/* Barra de Navegação Superior */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenNewOrder={() => setIsNewOrderOpen(true)}
        activeOrdersCount={activeOrdersCount}
        newQuotesCount={newQuotesCount}
        isConnectedSSE={isConnectedSSE}
      />

      {/* Conteúdo Principal com Abas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {currentTab === 'dashboard' && (
          <Dashboard
            stats={stats}
            onSelectOrder={(order) => setSelectedOrder(order)}
            onGoToKanban={() => setCurrentTab('kanban')}
          />
        )}

        {currentTab === 'kanban' && (
          <KanbanBoard
            orders={orders}
            chavePix={settings?.chavePix || 'contato@saborreal.com.br'}
            onOpenDetails={(order) => setSelectedOrder(order)}
            onOpenTicket={(order) => setTicketOrder(order)}
            onUpdateStatus={handleUpdateStatus}
          />
        )}

        {currentTab === 'cozinha' && <ProductionList />}

        {currentTab === 'catalogo' && <ProductCatalog />}

        {currentTab === 'configuracoes' && (
          <SettingsAndBot
            settings={settings}
            onSettingsSaved={(newSettings) => setSettings(newSettings)}
          />
        )}
      </main>

      {/* Modais Globais */}
      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          chavePix={settings?.chavePix || 'contato@saborreal.com.br'}
          onClose={() => setSelectedOrder(null)}
          onUpdateStatus={handleUpdateStatus}
          onUpdatePayment={handleUpdatePayment}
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
          onClose={() => setTicketOrder(null)}
        />
      )}

      {isNewOrderOpen && (
        <NewOrderModal
          isOpen={isNewOrderOpen}
          onClose={() => setIsNewOrderOpen(false)}
          onOrderCreated={loadData}
          defaultDeliveryFee={settings?.taxaEntregaPadrao || 12.0}
        />
      )}

      {/* Toast Flutuante de Notificação de Novo Pedido em Tempo Real */}
      {newOrderToast && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce duration-500">
          <div className="bg-chocolate-900 text-white p-4 rounded-2xl shadow-2xl border-2 border-caramel-500 max-w-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6 animate-pulse" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-caramel-400">
                  Novo Pedido via Bot!
                </span>
                <button
                  onClick={() => setNewOrderToast(null)}
                  className="text-stone-400 hover:text-white"
                >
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
    </div>
  );
}
export default App;
