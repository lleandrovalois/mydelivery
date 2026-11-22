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
  Check,
} from 'lucide-react';
import { Product, Client } from '../types/index.ts';
import { api, formatCurrency, formatPhone } from '../services/api.ts';

const CATEGORIAS = [
  'Todas',
  'Salgados Fritos',
  'Salgados Assados',
  'Doces Tradicionais',
  'Bolos/Tortas',
  'Kits Festa',
  'Bebidas',
];

const UNIDADES = ['Unidade', 'Cento', 'Meio Cento', 'Kg'];

export const ProductCatalog: React.FC = () => {
  const [subTab, setSubTab] = useState<'produtos' | 'clientes'>('produtos');

  // Estados de Produtos
  const [produtos, setProdutos] = useState<Product[]>([]);
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('Todas');
  const [searchProduto, setSearchProduto] = useState('');
  const [loadingProdutos, setLoadingProdutos] = useState(true);

  // Modal Produto
  const [modalProdutoAberto, setModalProdutoAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<Product | null>(null);
  const [formProduto, setFormProduto] = useState({
    nome: '',
    categoria: 'Salgados Fritos',
    unidade: 'Cento',
    preco: '',
    descricao: '',
    ativo: true,
  });

  // Estados de Clientes
  const [clientes, setClientes] = useState<Client[]>([]);
  const [searchCliente, setSearchCliente] = useState('');
  const [loadingClientes, setLoadingClientes] = useState(false);

  // Carregar produtos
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

  // Carregar clientes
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
        unidade: 'Cento',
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
      if (produtoEditando) {
        await api.updateProduct(produtoEditando.id, {
          nome: formProduto.nome,
          categoria: formProduto.categoria,
          unidade: formProduto.unidade,
          preco: parseFloat(formProduto.preco),
          descricao: formProduto.descricao,
          ativo: formProduto.ativo,
        });
      } else {
        await api.createProduct({
          nome: formProduto.nome,
          categoria: formProduto.categoria,
          unidade: formProduto.unidade,
          preco: parseFloat(formProduto.preco),
          descricao: formProduto.descricao,
          ativo: formProduto.ativo,
        });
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
      {/* Abas Superiores: Produtos vs Clientes */}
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

      {/* ABA PRODUTOS */}
      {subTab === 'produtos' && (
        <div className="space-y-6">
          {/* Categorias & Busca */}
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

          {/* Grid de Produtos */}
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
                        <h3 className="font-extrabold text-base text-chocolate-900 mt-0.5">
                          {prod.nome}
                        </h3>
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
                      <span className="text-[10px] text-stone-400 block font-semibold">
                        Por {prod.unidade}
                      </span>
                      <span className="font-extrabold text-base text-chocolate-900">
                        {formatCurrency(prod.preco)}
                      </span>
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

      {/* ABA CLIENTES */}
      {subTab === 'clientes' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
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
          </div>

          {loadingClientes ? (
            <div className="flex justify-center p-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-caramel-600"></div>
            </div>
          ) : clientes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {clientes.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl p-5 border border-warmborder shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <h4 className="font-bold text-sm text-chocolate-900">{c.nome}</h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-caramel-100 text-caramel-800">
                        {c._count?.orders || 0} pedido(s)
                      </span>
                    </div>

                    <p className="text-xs text-stone-600 mt-1 font-mono">
                      {formatPhone(c.telefone)}
                    </p>

                    {c.endereco && (
                      <p className="text-xs text-stone-500 mt-2 flex items-start">
                        <MapPin className="w-3.5 h-3.5 mr-1 shrink-0 mt-0.5 text-stone-400" />
                        <span>{c.endereco}</span>
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-stone-100 flex justify-end">
                    <button
                      onClick={() => {
                        const clean = c.telefone.replace(/\D/g, '');
                        window.open(`https://wa.me/55${clean}`, '_blank');
                      }}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Chamar no WhatsApp</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center border border-warmborder">
              <Users className="w-12 h-12 text-stone-300 mx-auto mb-2" />
              <p className="text-sm text-stone-500">Nenhum cliente cadastrado ainda.</p>
            </div>
          )}
        </div>
      )}

      {/* Modal Criar/Editar Produto */}
      {modalProdutoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-warmborder">
            <div className="px-6 py-4 bg-chocolate-800 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {produtoEditando ? 'Editar Produto' : 'Novo Produto do Cardápio'}
              </h3>
              <button
                onClick={() => setModalProdutoAberto(false)}
                className="p-1 rounded-full hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarProduto} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">
                  Nome do Produto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Coxinha Cremosa de Frango com Catupiry"
                  value={formProduto.nome}
                  onChange={(e) => setFormProduto({ ...formProduto, nome: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">
                    Categoria *
                  </label>
                  <select
                    value={formProduto.categoria}
                    onChange={(e) => setFormProduto({ ...formProduto, categoria: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  >
                    {CATEGORIAS.filter((c) => c !== 'Todas').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">
                    Unidade de Medida *
                  </label>
                  <select
                    value={formProduto.unidade}
                    onChange={(e) => setFormProduto({ ...formProduto, unidade: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  >
                    {UNIDADES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">
                  Preço de Venda (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Ex: 120.00"
                  value={formProduto.preco}
                  onChange={(e) => setFormProduto({ ...formProduto, preco: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">
                  Descrição / Detalhes dos Ingredientes
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Massa leve de batata, recheio farto temperado com Catupiry original."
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
