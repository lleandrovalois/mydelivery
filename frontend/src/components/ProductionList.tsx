import React, { useState, useEffect } from 'react';
import { ChefHat, Calendar, Printer, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ProductionConsolidatedResponse } from '../types/index.ts';
import { api, formatDateShort } from '../services/api.ts';

export const ProductionList: React.FC = () => {
  const [periodo, setPeriodo] = useState<string>('hoje');
  const [data, setData] = useState<ProductionConsolidatedResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProduction = async () => {
    try {
      setLoading(true);
      const res = await api.getKitchenProduction(periodo);
      setData(res);
    } catch (err) {
      console.error('Erro ao buscar lista de produção:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduction();
  }, [periodo]);

  const handlePrint = () => {
    window.print();
  };

  const periodos = [
    { id: 'hoje', label: 'Hoje' },
    { id: 'amanha', label: 'Amanhã' },
    { id: 'proximos_7_dias', label: 'Próximos 7 Dias' },
    { id: 'todos', label: 'Todas as Encomendas' },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Cabeçalho */}
      <div className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 rounded-2xl bg-caramel-100 text-caramel-800 flex items-center justify-center">
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-chocolate-900">
                Lista Consolidada de Produção (Cozinha)
              </h1>
              <p className="text-xs text-stone-500">
                Total acumulado de salgados, doces e bolos agendados para a equipe de confeitaria e cozinha
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
          <button
            onClick={fetchProduction}
            className="p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
            title="Atualizar Dados"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-chocolate-700 hover:bg-chocolate-800 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir para Cozinha</span>
          </button>
        </div>
      </div>

      {/* Seletor de Período */}
      <div className="flex items-center space-x-2 bg-stone-100/70 p-1.5 rounded-2xl w-fit">
        {periodos.map((p) => {
          const isActive = periodo === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setPeriodo(p.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                isActive
                  ? 'bg-chocolate-700 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Conteúdo Consolidado */}
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-caramel-600"></div>
        </div>
      ) : data && data.itensConsolidados.length > 0 ? (
        <div className="space-y-4">
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 text-xs text-amber-900 flex items-center justify-between">
            <span>
              📦 <strong>{data.totalPedidosEnvolvidos} pedidos agendados</strong> para o período selecionado.
            </span>
            <span className="text-stone-500 font-mono text-[11px]">
              Atualizado em tempo real
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.itensConsolidados.map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm hover:border-caramel-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-base text-chocolate-900 leading-snug">
                      {item.nomeProduto}
                    </h3>
                  </div>

                  {/* Badge Grande de Quantidade Total */}
                  <div className="mt-3 flex items-baseline space-x-2 p-3 rounded-xl bg-gradient-to-r from-chocolate-50 to-caramel-50 border border-warmborder">
                    <span className="text-xs uppercase font-bold text-chocolate-700">Total a produzir:</span>
                    <span className="text-2xl font-black text-caramel-700">
                      {item.quantidadeTotal}
                    </span>
                    <span className="text-xs font-bold text-stone-500">
                      {item.unidade}{item.quantidadeTotal > 1 && item.unidade !== 'Kg' ? 's' : ''}
                    </span>
                  </div>

                  {/* Lista de Pedidos & Observações Específicas */}
                  <div className="mt-4 space-y-2">
                    <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">
                      Detalhamento por Pedido ({item.pedidosRef.length}):
                    </span>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {item.pedidosRef.map((ref, rIdx) => (
                        <div
                          key={rIdx}
                          className="p-2 rounded-xl bg-stone-50 border border-stone-100 text-xs"
                        >
                          <div className="flex justify-between items-center text-stone-700 font-semibold">
                            <span>
                              <strong className="text-chocolate-800">{ref.pedidoNumero}</strong> - {ref.clienteNome}
                            </span>
                            <span className="text-caramel-700 font-bold">
                              {ref.quantidade} {item.unidade}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-400 mt-0.5">
                            Entrega: {formatDateShort(ref.dataHoraEntrega)}
                          </div>
                          {ref.observacao && (
                            <div className="mt-1 p-1 bg-amber-50 rounded text-amber-900 font-medium text-[11px]">
                              ⚠️ {ref.observacao}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-12 text-center border border-warmborder">
          <ChefHat className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h3 className="font-bold text-base text-stone-700">Nenhum item para produção</h3>
          <p className="text-xs text-stone-400 mt-1 max-w-sm mx-auto">
            Não há pedidos confirmados ou em produção agendados para este período no momento.
          </p>
        </div>
      )}
    </div>
  );
};
