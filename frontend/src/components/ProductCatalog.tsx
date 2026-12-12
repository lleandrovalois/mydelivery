import React, { useState, useEffect } from 'react';
import {
  CakeSlice,
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  Power,
  MessageCircle,
  MapPin,
  X,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import { Product, Client } from '../types/index.ts';
import { api, buildWhatsAppUrl, formatCurrency, formatDateTime, formatPhone } from '../services/api.ts';

interface ProductCatalogProps {
  botGloballyPaused?: boolean;
  botPauseBusy?: boolean;
  botPausedUntil?: string | null;
  onToggleGlobalBotPause?: (pausado: boolean, minutos?: number) => void;
}

const CATEGORIAS = [
  'Todas',
  'Salgados Fritos',
  'Salgados Assados',
  'Doces Tradicionais',
  'Bolos/Tortas',
  'Kits Festa',
  'Bebidas',
  'Outros',
];

const UNIDADES = ['Unidade', 'Cento', 'Meio Cento', 'Kg', 'Combo', 'Porção'];

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  botGloballyPaused = false,
  botPauseBusy = false,
  botPausedUntil = null,
  onToggleGlobalBotPause,
}) => {
  const [subTab, setSubTab] = useState<'produtos' | 'clientes'>('produtos');

  const [produtos, setProdutos] = useState<Product[]>([]);
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('Todas');
  const [searchProduto, setSearchProduto] = useState('');
  const [loadingProdutos, setLoadingProdutos] = useState(true);

  const [modalProdutoAberto, setModalProdutoAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<Product | null>(null);
  const [formProduto, setFormProduto] = useState({
    nome: '',
    categoria: 'Salgados Fritos',
    unidade: 'Unidade',
    preco: '',
    descricao: '',
    ativo: true,
  });

  const [clientes, setClientes] = useState<Client[]>([]);
  const [searchCliente, setSearchCliente] = useState('');
  const [loadingClientes, setLoadingClientes] = useState(false);

  const fetchProdutos = async () => {
    try {
      setLoadingProdutos(true);
      const cat = categoriaAtiva === 'Todas' ? undefined : categoriaAtiva;
      const data = await api.getProducts({ categoria: cat, search: searchProduto || undefined });
      setProdutos(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingProdutos(false);
    }
  };

  const fetchClientes = async () => {
    try {
      setLoadingClientes(true);
      const data = await api.getClients(searchCliente || undefined);
      setClientes(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingClientes(false);
    }
  };

  useEffect(() => {
    if (subTab === 'produtos') {
      fetchProdutos();
    } else {
      fetchClientes();
    }
  }, [subTab, categoriaAtiva, searchProduto, searchCliente]);

  const handleToggleAtivo = async (id: string) => {
    try {
      const atualizado = await api.toggleProductActive(id);
      setProdutos((prev) => prev.map((p) => (p.id === id ? atualizado : p)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteProduto = async (id: string) => {
    if (!confirm('Deseja realmente excluir este produto?')) return;
    try {
      await api.deleteProduct(id);
      setProdutos((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      alert(err.message || 'Erro ao excluir produto');
    }
  };

  const handleToggleBotPause = async (client: Client) => {
    const isPaused = Boolean(client.botPausedUntil && new Date(client.botPausedUntil) > new Date());
    try {
      const updated = await api.toggleClientBotPause(client.id, isPaused ? 0 : 45);
      setClientes((prev) => prev.map((c) => (c.id === client.id ? { ...c, botPausedUntil: updated.botPausedUntil } : c)));
    } catch (err) {
      console.error(err);
      alert('Erro ao alterar status do bot para este cliente.');
    }
  };

  const handleOpenModalProduto = (prod?: Product) => {
    if (prod) {
      setProdutoEditando(prod);
      setFormProduto({
        nome: prod.nome,
        categoria: prod.categoria,
        unidade: prod.unidade,
        preco: String(prod.preco),
        descricao: prod.descricao || '',
        ativo: prod.ativo,
      });
    } else {
      setProdutoEditando(null);
      setFormProduto({
        nome: '',
        categoria: categoriaAtiva === 'Todas' ? 'Salgados Fritos' : categoriaAtiva,
        unidade: 'Unidade',
        preco: '',
        descricao: '',
        ativo: true,
      });
    }
    setModalProdutoAberto(true);
  };

  const handleSalvarProduto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProduto.nome || !formProduto.preco) {
      alert('Preencha nome e preço');
      return;
    }

    try {
      const payload = {
        nome: formProduto.nome,
        categoria: formProduto.categoria,
        unidade: formProduto.unidade,
        preco: parseFloat(formProduto.preco),
        descricao: formProduto.descricao,
        ativo: formProduto.ativo,
      };
      if (produtoEditando) {
        await api.updateProduct(produtoEditando.id, payload);
      } else {
        await api.createProduct(payload);
      }
      setModalProdutoAberto(false);
      fetchProdutos();
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar produto');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between border-b border-warmborder pb-4">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setSubTab('produtos')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all ${
              subTab === 'produtos'
                ? 'bg-chocolate-700 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900 hover:bg-white'
            }`}
          >
            <CakeSlice className="w-4 h-4" />
            <span>Cardápio de Produtos</span>
          </button>

          <button
            onClick={() => setSubTab('clientes')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all ${
              subTab === 'clientes'
                ? 'bg-chocolate-700 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900 hover:bg-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Base de Clientes</span>
          </button>
        </div>

        {subTab === 'produtos' && (
          <button
            onClick={() => handleOpenModalProduto()}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-2xl bg-caramel-600 hover:bg-caramel-700 text-white text-xs font-bold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Produto</span>
          </button>
        )}
      </div>

      {subTab === 'produtos' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
              {CATEGORIAS.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoriaAtiva(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    categoriaAtiva === cat
                      ? 'bg-caramel-600 text-white shadow-sm'
                      : 'bg-white text-stone-600 border border-warmborder hover:bg-stone-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
              <input
                type="text"
                placeholder="Buscar produto no cardápio..."
                value={searchProduto}
                onChange={(e) => setSearchProduto(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl text-xs border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-caramel-500"
              />
            </div>
          </div>

          {loadingProdutos ? (
            <div className="flex justify-center p-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-caramel-600"></div>
            </div>
          ) : produtos.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {produtos.map((prod) => (
                <div
                  key={prod.id}
                  className={`bg-white rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                    prod.ativo
                      ? 'border-warmborder hover:border-caramel-300 shadow-sm'
                      : 'border-stone-200 opacity-60 bg-stone-50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-caramel-700 block">
                          {prod.categoria}
                        </span>
                        <h3 className="font-extrabold text-base text-chocolate-900 mt-0.5">{prod.nome}</h3>
                      </div>
                      <button
                        onClick={() => handleToggleAtivo(prod.id)}
                        className={`p-1.5 rounded-lg text-xs font-bold transition-colors ${
                          prod.ativo
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                        }`}
                        title={prod.ativo ? 'Produto Ativo no Bot' : 'Produto Inativo'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                      {prod.descricao || 'Sem descrição cadastrada.'}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-stone-400 block font-semibold">Por {prod.unidade}</span>
                      <span className="font-extrabold text-base text-chocolate-900">{formatCurrency(prod.preco)}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => handleOpenModalProduto(prod)}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-chocolate-800 hover:bg-stone-100 transition-colors"
                        title="Editar Produto"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteProduto(prod.id)}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Excluir Produto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center border border-warmborder">
              <CakeSlice className="w-12 h-12 text-stone-300 mx-auto mb-2" />
              <p className="text-sm text-stone-500">Nenhum produto encontrado nesta categoria.</p>
            </div>
          )}
        </div>
      )}

      {subTab === 'clientes' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
              <input
                type="text"
                placeholder="Buscar cliente por nome, telefone..."
                value={searchCliente}
                onChange={(e) => setSearchCliente(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl text-xs border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-caramel-500"
              />
            </div>

            {onToggleGlobalBotPause && (
              <div className="flex flex-wrap items-center gap-2">
                {botGloballyPaused ? (
                  <button
                    type="button"
                    disabled={botPauseBusy}
                    onClick={() => onToggleGlobalBotPause(false)}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>
                      Retomar Bot para Todos
                      {botPausedUntil ? ` (pausado até ${formatDateTime(botPausedUntil)})` : ''}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={botPauseBusy}
                      onClick={() => onToggleGlobalBotPause(true)}
                      className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-amber-950 shadow-sm transition-colors"
                    >
                      <PauseCircle className="w-4 h-4" />
                      <span>Pausar Bot para Todos</span>
                    </button>
                    <button
                      type="button"
                      disabled={botPauseBusy}
                      onClick={() => onToggleGlobalBotPause(true, 60)}
                      className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors"
                      title="Pausar o bot para todos os clientes por 1 hora"
                    >
                      <span>1h</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {loadingClientes ? (
            <div className="flex justify-center p-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-caramel-600"></div>
            </div>
          ) : clientes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {clientes.map((c) => {
                const isPaused = Boolean(c.botPausedUntil && new Date(c.botPausedUntil) > new Date());
                return (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="font-bold text-sm text-chocolate-900">{c.nome}</h4>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-caramel-100 text-caramel-800 shrink-0">
                          {c._count?.orders || 0} pedido(s)
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 mt-1 font-mono">{formatPhone(c.telefone)}</p>
                      {c.endereco && (
                        <p className="text-xs text-stone-500 mt-2 flex items-start">
                          <MapPin className="w-3.5 h-3.5 mr-1 shrink-0 mt-0.5 text-stone-400" />
                          <span>{c.endereco}</span>
                        </p>
                      )}
                      {isPaused && (
                        <span className="inline-block mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Bot pausado (atendimento humano)
                        </span>
                      )}
                    </div>

                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleToggleBotPause(c)}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          isPaused
                            ? 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                        }`}
                        title={isPaused ? 'Retomar atendimento automático do bot' : 'Pausar bot por 45 min para falar manualmente'}
                      >
                        {isPaused ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                        <span>{isPaused ? 'Retomar Bot' : 'Pausar Bot'}</span>
                      </button>

                      <button
                        onClick={() => window.open(buildWhatsAppUrl(c.telefone), '_blank')}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center border border-warmborder">
              <Users className="w-12 h-12 text-stone-300 mx-auto mb-2" />
              <p className="text-sm text-stone-500">Nenhum cliente cadastrado ainda.</p>
            </div>
          )}
        </div>
      )}

      {modalProdutoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-warmborder">
            <div className="px-6 py-4 bg-chocolate-800 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {produtoEditando ? 'Editar Produto' : 'Novo Produto do Cardápio'}
              </h3>
              <button onClick={() => setModalProdutoAberto(false)} className="p-1 rounded-full hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarProduto} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">Nome do Produto *</label>
                <input
                  type="text"
                  required
                  value={formProduto.nome}
                  onChange={(e) => setFormProduto({ ...formProduto, nome: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Categoria *</label>
                  <select
                    value={formProduto.categoria}
                    onChange={(e) => setFormProduto({ ...formProduto, categoria: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  >
                    {CATEGORIAS.filter((c) => c !== 'Todas').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Unidade *</label>
                  <select
                    value={formProduto.unidade}
                    onChange={(e) => setFormProduto({ ...formProduto, unidade: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  >
                    {UNIDADES.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">Preço de Venda (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formProduto.preco}
                  onChange={(e) => setFormProduto({ ...formProduto, preco: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={formProduto.descricao}
                  onChange={(e) => setFormProduto({ ...formProduto, descricao: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="chk-ativo"
                  checked={formProduto.ativo}
                  onChange={(e) => setFormProduto({ ...formProduto, ativo: e.target.checked })}
                  className="w-4 h-4 text-caramel-600 rounded"
                />
                <label htmlFor="chk-ativo" className="text-xs font-semibold text-stone-700">
                  Disponível para venda no Bot do WhatsApp
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setModalProdutoAberto(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-caramel-600 hover:bg-caramel-700 text-white shadow-sm"
                >
                  Salvar Produto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
