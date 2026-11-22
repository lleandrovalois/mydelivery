import React from 'react';
import {
  LayoutDashboard,
  Columns3,
  ChefHat,
  CakeSlice,
  Bot,
  PlusCircle,
  Radio,
  Sparkles,
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenNewOrder: () => void;
  activeOrdersCount: number;
  newQuotesCount: number;
  isConnectedSSE: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onOpenNewOrder,
  activeOrdersCount,
  newQuotesCount,
  isConnectedSSE,
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'kanban',
      label: 'Quadro Kanban',
      icon: Columns3,
      badge: newQuotesCount > 0 ? `${newQuotesCount} novo(s)` : undefined,
      badgeColor: 'bg-emerald-600 text-white',
    },
    { id: 'cozinha', label: 'Cozinha (Produção)', icon: ChefHat },
    { id: 'catalogo', label: 'Cardápio & Clientes', icon: CakeSlice },
    { id: 'configuracoes', label: 'Configurações & Bot', icon: Bot },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-warmborder shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo & Marca da Doceria */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setCurrentTab('dashboard')}>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-chocolate-700 to-caramel-600 flex items-center justify-center shadow-md shadow-chocolate-700/20 text-white">
              <Sparkles className="w-6 h-6 animate-pulse-subtle" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-xl text-chocolate-800 tracking-tight">Sabor Real</span>
                <span className="text-xs uppercase font-semibold px-2 py-0.5 rounded-full bg-caramel-100 text-caramel-800 border border-caramel-200">
                  Artesanal
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium">Doces & Salgados Finos • Gestão & Bot</p>
            </div>
          </div>

          {/* Navegação Principal */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  className={`flex items-center space-x-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 relative ${
                    isActive
                      ? 'bg-chocolate-700 text-white shadow-sm shadow-chocolate-700/25'
                      : 'text-stone-600 hover:text-chocolate-800 hover:bg-chocolate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-caramel-300' : 'text-stone-400'}`} />
                  <span>{item.label}</span>

                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${item.badgeColor} animate-pulse`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Lado Direito: Status Conexão SSE & Botão Novo Pedido */}
          <div className="flex items-center space-x-3">
            <div
              className={`hidden sm:flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border ${
                isConnectedSSE
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
              title={isConnectedSSE ? 'Conexão em Tempo Real Ativa (SSE)' : 'Reconectando ao servidor...'}
            >
              <Radio className={`w-3.5 h-3.5 ${isConnectedSSE ? 'text-emerald-500 animate-pulse' : 'text-amber-500'}`} />
              <span className="text-[11px]">{isConnectedSSE ? 'Ao Vivo (Bot Ativo)' : 'Reconectando'}</span>
            </div>

            <button
              onClick={onOpenNewOrder}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-caramel-600 hover:bg-caramel-700 text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-200 active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Novo Pedido</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navegação Mobile */}
      <div className="md:hidden flex overflow-x-auto px-4 py-2 space-x-1 border-t border-warmborder bg-white">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                isActive
                  ? 'bg-chocolate-700 text-white'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.badge && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
};
