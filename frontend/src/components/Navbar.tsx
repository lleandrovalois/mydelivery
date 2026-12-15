import React from 'react';
import {
  LayoutDashboard,
  Columns3,
  ChefHat,
  CakeSlice,
  Bot,
  PlusCircle,
  Radio,
  Store,
  LogOut,
  WifiOff,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  BarChart3,
} from 'lucide-react';
import { WhatsAppStatus } from '../services/api.ts';

interface NavbarProps {
  nomeLoja: string;
  subtituloLoja: string;
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenNewOrder: () => void;
  activeOrdersCount: number;
  newQuotesCount: number;
  isConnectedSSE: boolean;
  whatsappStatus: WhatsAppStatus | null;
  botGloballyPaused: boolean;
  botPauseBusy: boolean;
  onToggleGlobalBotPause: (pausado: boolean, minutos?: number) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  nomeLoja,
  subtituloLoja,
  currentTab,
  setCurrentTab,
  onOpenNewOrder,
  newQuotesCount,
  isConnectedSSE,
  whatsappStatus,
  botGloballyPaused,
  botPauseBusy,
  onToggleGlobalBotPause,
  onLogout,
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'kanban',
      label: 'Kanban',
      icon: Columns3,
      badge: newQuotesCount > 0 ? `${newQuotesCount}` : undefined,
      badgeColor: 'bg-emerald-600 text-white',
    },
    { id: 'cozinha', label: 'Cozinha', icon: ChefHat },
    { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
    { id: 'catalogo', label: 'Cardápio', icon: CakeSlice },
    { id: 'configuracoes', label: 'Configurações', icon: Bot },
  ];

  const waConnected = whatsappStatus?.connected;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-warmborder shadow-sm no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setCurrentTab('dashboard')}>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-chocolate-700 to-caramel-600 flex items-center justify-center shadow-md shadow-chocolate-700/20 text-white shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg text-chocolate-800 tracking-tight truncate max-w-[180px] sm:max-w-[240px]">
                  {nomeLoja}
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium truncate max-w-[200px] sm:max-w-[260px]">
                {subtituloLoja}
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 relative ${
                    isActive
                      ? 'bg-chocolate-700 text-white shadow-sm shadow-chocolate-700/25'
                      : 'text-stone-600 hover:text-chocolate-800 hover:bg-chocolate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-caramel-300' : 'text-stone-400'}`} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${item.badgeColor} animate-pulse`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={botPauseBusy}
              onClick={() => onToggleGlobalBotPause(!botGloballyPaused)}
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                botGloballyPaused
                  ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200'
              }`}
              title={
                botGloballyPaused
                  ? 'Bot pausado para TODOS os clientes. Clique para retomar.'
                  : 'Clique para pausar o bot para TODOS os clientes.'
              }
            >
              {botGloballyPaused ? (
                <PlayCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              ) : (
                <PauseCircle className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              )}
              <span className="text-[11px] whitespace-nowrap">
                {botPauseBusy ? '...' : botGloballyPaused ? 'Bot Pausado' : 'Pausar Bot'}
              </span>
            </button>

            {whatsappStatus && (
              <a
                href="/api/configuracoes/qrcode"
                target="_blank"
                rel="noopener noreferrer"
                className={`hidden xl:flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  waConnected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100 animate-pulse'
                }`}
                title={
                  waConnected
                    ? 'WhatsApp do Robô conectado! Clique para ver status.'
                    : 'WhatsApp DESCONECTADO! Clique para abrir o QR Code e reconectar.'
                }
              >
                {waConnected ? (
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-rose-600" />
                )}
                <span className="text-[11px] font-semibold">
                  {waConnected ? 'WhatsApp OK' : 'WhatsApp Offline'}
                </span>
              </a>
            )}

            <div
              className={`hidden sm:flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border ${
                isConnectedSSE
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
              title={isConnectedSSE ? 'Conexão em Tempo Real Ativa (SSE)' : 'Reconectando ao servidor...'}
            >
              <Radio className={`w-3.5 h-3.5 ${isConnectedSSE ? 'text-emerald-500 animate-pulse' : 'text-amber-500'}`} />
              <span className="text-[11px]">{isConnectedSSE ? 'Ao Vivo' : 'Reconectando'}</span>
            </div>

            <button
              onClick={onOpenNewOrder}
              className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-caramel-600 hover:bg-caramel-700 text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-200 active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Novo Pedido</span>
            </button>

            <button
              onClick={onLogout}
              className="p-2.5 rounded-xl text-stone-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
              title="Sair do Painel"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="md:hidden flex overflow-x-auto px-4 py-2 space-x-1 border-t border-warmborder bg-white">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                isActive ? 'bg-chocolate-700 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.badge && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>}
            </button>
          );
        })}
      </div>
    </header>
  );
};
