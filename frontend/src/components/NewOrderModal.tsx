import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { BairroTaxa, Product } from '../types/index.ts';
import { api, formatCurrency, toLocalDateTimeInput } from '../services/api.ts';

interface NewOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: () => void;
  defaultDeliveryFee: number;
  percentualSinal: number;
  taxasPorBairro?: BairroTaxa[];
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  isOpen,
  onClose,
  onOrderCreated,
  defaultDeliveryFee,
  percentualSinal,
  taxasPorBairro = [],
}) => {
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const [selectedObs, setSelectedObs] = useState<string>('');

  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [clienteEndereco, setClienteEndereco] = useState('');
  const [savedAddresses, setSavedAddresses] = useState<string[]>([]);
  const [tipoEntrega, setTipoEntrega] = useState<'ENTREGA' | 'RETIRADA'>('ENTREGA');
  const [dataHoraEntrega, setDataHoraEntrega] = useState('');
  const [taxaEntrega, setTaxaEntrega] = useState(defaultDeliveryFee);
  const [formaPagamento, setFormaPagamento] = useState('PIX');
  const [statusPagamento, setStatusPagamento] = useState<'PENDENTE' | 'SINAL_PAGO' | 'PAGO_INTEGRAL'>('SINAL_PAGO');
  const [observacoesGerais, setObservacoesGerais] = useState('');

  const [itens, setItens] = useState<{
    produtoId: string;
    nomeProduto: string;
    unidade: string;
    precoUnitario: number;
    quantidade: number;
    subtotal: number;
    observacao?: string;
  }[]>([]);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      api.getProducts({ ativo: 'true' }).then(setCatalog).catch(console.error);
      setTaxaEntrega(defaultDeliveryFee);
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(15, 0, 0, 0);
      setDataHoraEntrega(toLocalDateTimeInput(d));
    }
  }, [isOpen, defaultDeliveryFee]);

  // Busca cliente existente pelo telefone para oferecer os últimos 5 endereços utilizados
  useEffect(() => {
    if (!isOpen) return;
    const digits = clienteTelefone.replace(/\D/g, '');
    if (digits.length < 8) {
      setSavedAddresses([]);
      return;
    }
    const timer = setTimeout(() => {
      const searchSuffix = digits.slice(-8);
      api
        .getClients(searchSuffix)
        .then((clients) => {
          const matched = clients.find((c) => c.telefone.replace(/\D/g, '').endsWith(searchSuffix));
          if (matched) {
            if (!clienteNome.trim() && matched.nome) {
              setClienteNome(matched.nome);
            }
            const addrs = (matched.enderecos || []).map((a) => a.endereco).filter(Boolean);
            if (addrs.length === 0 && matched.endereco) {
              addrs.push(matched.endereco);
            }
            setSavedAddresses(addrs.slice(0, 5));
          } else {
            setSavedAddresses([]);
          }
        })
        .catch(() => setSavedAddresses([]));
    }, 350);
    return () => clearTimeout(timer);
  }, [clienteTelefone, isOpen]);

  // Aplica taxa do bairro automaticamente se configurado
  useEffect(() => {
    if (tipoEntrega !== 'ENTREGA' || !clienteEndereco || taxasPorBairro.length === 0) return;
    const norm = clienteEndereco.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const match = [...taxasPorBairro]
      .sort((a, b) => b.bairro.length - a.bairro.length)
      .find((t) => norm.includes(t.bairro.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));
    if (match) {
      setTaxaEntrega(match.taxa);
    }
  }, [clienteEndereco, tipoEntrega, taxasPorBairro]);

  if (!isOpen) return null;

  const handleAddItem = () => {
    if (!selectedProductId) return;
    const prod = catalog.find((p) => p.id === selectedProductId);
    if (!prod) return;

    const subtotal = prod.preco * selectedQty;
    setItens([
      ...itens,
      {
        produtoId: prod.id,
        nomeProduto: prod.nome,
        unidade: prod.unidade,
        precoUnitario: prod.preco,
        quantidade: selectedQty,
        subtotal,
        observacao: selectedObs || undefined,
      },
    ]);

    setSelectedProductId('');
    setSelectedQty(1);
    setSelectedObs('');
  };

  const handleRemoveItem = (index: number) => {
    setItens(itens.filter((_, idx) => idx !== index));
  };

  const subtotal = itens.reduce((sum, item) => sum + item.subtotal, 0);
  const taxaEfetiva = tipoEntrega === 'ENTREGA' ? Number(taxaEntrega) || 0 : 0;
  const total = subtotal + taxaEfetiva;
  const valorSinal = Math.round(total * (percentualSinal / 100) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteNome || !clienteTelefone) {
      alert('Nome e telefone do cliente são obrigatórios');
      return;
    }
    if (itens.length === 0) {
      alert('Adicione pelo menos 1 item ao pedido');
      return;
    }

    try {
      setSubmitting(true);
      await api.createManualOrder({
        cliente: {
          nome: clienteNome,
          telefone: clienteTelefone,
          endereco: clienteEndereco || undefined,
        },
        tipoEntrega,
        dataHoraEntrega: new Date(dataHoraEntrega).toISOString(),
        itens,
        taxaEntrega: taxaEfetiva,
        formaPagamento,
        statusPagamento,
        observacoesGerais,
      });

      setClienteNome('');
      setClienteTelefone('');
      setClienteEndereco('');
      setObservacoesGerais('');
      setItens([]);
      onOrderCreated();
      onClose();
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Erro ao registrar pedido');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden border border-warmborder max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-chocolate-800 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShoppingBag className="w-5 h-5 text-caramel-400" />
            <h3 className="font-bold text-base">Novo Pedido Manual (Balcão / Telefone)</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-white/10 text-white/80">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1 bg-stone-50/50">
          <div className="bg-white p-4 rounded-2xl border border-warmborder space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-chocolate-800">1. Dados do Cliente</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-stone-600 block mb-1">Nome do Cliente *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Amanda Souza"
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600 block mb-1">WhatsApp / Telefone *</label>
                <input
                  type="text"
                  required
                  placeholder="DDD + número"
                  value={clienteTelefone}
                  onChange={(e) => setClienteTelefone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-stone-600 block mb-1">
                  Endereço Completo de Entrega (Opcional se retirada)
                </label>
                <input
                  type="text"
                  placeholder="Rua, Número, Apto, Bairro..."
                  value={clienteEndereco}
                  onChange={(e) => setClienteEndereco(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
                {savedAddresses.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                      Últimos endereços deste cliente (clique para usar):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {savedAddresses.map((addr, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setClienteEndereco(addr)}
                          className={`text-[11px] px-2.5 py-1 rounded-lg border text-left transition-colors ${
                            clienteEndereco === addr
                              ? 'bg-caramel-100 border-caramel-400 text-chocolate-900 font-semibold'
                              : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          {idx + 1}. {addr}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-warmborder space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-chocolate-800">2. Entrega e Data/Hora</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-stone-600 block mb-1">Tipo de Entrega</label>
                <select
                  value={tipoEntrega}
                  onChange={(e) => setTipoEntrega(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                >
                  <option value="ENTREGA">Entrega no Endereço</option>
                  <option value="RETIRADA">Retirada no Balcão</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600 block mb-1">Data e Horário</label>
                <input
                  type="datetime-local"
                  required
                  value={dataHoraEntrega}
                  onChange={(e) => setDataHoraEntrega(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>
              {tipoEntrega === 'ENTREGA' && (
                <div>
                  <label className="text-xs font-semibold text-stone-600 block mb-1">Taxa de Entrega (R$)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={taxaEntrega}
                    onChange={(e) => setTaxaEntrega(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-warmborder space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-chocolate-800">3. Itens do Pedido</h4>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-6">
                <label className="text-[11px] font-semibold text-stone-500 block mb-1">Produto do Cardápio</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                >
                  <option value="">Selecione um produto...</option>
                  {catalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} ({p.unidade}) - {formatCurrency(p.preco)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold text-stone-500 block mb-1">Qtd</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={selectedQty}
                  onChange={(e) => setSelectedQty(parseFloat(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 text-center focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="text-[11px] font-semibold text-stone-500 block mb-1">Observação</label>
                <input
                  type="text"
                  placeholder="Obs do item"
                  value={selectedObs}
                  onChange={(e) => setSelectedObs(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>
              <div className="sm:col-span-1">
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full p-2 rounded-xl bg-caramel-600 hover:bg-caramel-700 text-white flex items-center justify-center transition-colors"
                  title="Adicionar Item"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {itens.length > 0 ? (
              <div className="mt-3 divide-y divide-stone-100 border-t border-stone-100 pt-2">
                {itens.map((it, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-chocolate-900">
                        {it.quantidade}x {it.nomeProduto}
                      </span>
                      <span className="text-stone-400 ml-1">({it.unidade})</span>
                      {it.observacao && <p className="text-[11px] text-amber-800 italic">Obs: {it.observacao}</p>}
                    </div>
                    <div className="flex items-center space-x-3">
                      <span className="font-bold text-chocolate-900">{formatCurrency(it.subtotal)}</span>
                      <button type="button" onClick={() => handleRemoveItem(idx)} className="text-stone-400 hover:text-rose-600">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-400 italic text-center py-2">Nenhum item adicionado ainda.</p>
            )}
          </div>

          <div className="bg-white p-4 rounded-2xl border border-warmborder space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-chocolate-800">4. Pagamento e Observações</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-stone-600 block mb-1">Forma de Pagamento</label>
                <select
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                >
                  <option value="PIX">PIX</option>
                  <option value="CARTAO">Cartão de Crédito/Débito</option>
                  <option value="DINHEIRO">Dinheiro</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-600 block mb-1">Status Inicial do Pagamento</label>
                <select
                  value={statusPagamento}
                  onChange={(e) => setStatusPagamento(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                >
                  <option value="SINAL_PAGO">Sinal ({percentualSinal}%) Já Pago</option>
                  <option value="PAGO_INTEGRAL">100% Quitado</option>
                  <option value="PENDENTE">Pendente</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-600 block mb-1">Observações Gerais</label>
              <textarea
                rows={2}
                placeholder="Ponto de referência, troco, recado..."
                value={observacoesGerais}
                onChange={(e) => setObservacoesGerais(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
              />
            </div>

            <div className="p-3 bg-chocolate-50/70 rounded-xl space-y-1 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal:</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Taxa Entrega:</span>
                <span>{formatCurrency(taxaEfetiva)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-sm text-chocolate-900 pt-1 border-t border-chocolate-200">
                <span>TOTAL:</span>
                <span>{formatCurrency(total)}</span>
              </div>
              {percentualSinal > 0 && (
                <div className="flex justify-between text-[11px] font-bold text-caramel-800">
                  <span>Sinal ({percentualSinal}%):</span>
                  <span>{formatCurrency(valorSinal)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-caramel-600 hover:bg-caramel-700 text-white shadow-sm transition-all"
            >
              {submitting ? 'Salvando...' : 'Criar Pedido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
