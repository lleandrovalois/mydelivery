import {
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Client,
  StoreSettings,
  DashboardStats,
  ProductionConsolidatedResponse,
} from '../types/index.ts';

const API_BASE = '/api';

export const api = {
  // Pedidos
  async getOrders(params?: { status?: string; origem?: string; search?: string }): Promise<Order[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.origem) query.append('origem', params.origem);
    if (params?.search) query.append('search', params.search);

    const res = await fetch(`${API_BASE}/pedidos?${query.toString()}`);
    if (!res.ok) throw new Error('Falha ao buscar pedidos');
    return res.json();
  },

  async getOrderById(id: string): Promise<Order> {
    const res = await fetch(`${API_BASE}/pedidos/${id}`);
    if (!res.ok) throw new Error('Falha ao buscar pedido');
    return res.json();
  },

  async createManualOrder(data: any): Promise<Order> {
    const res = await fetch(`${API_BASE}/pedidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao criar pedido');
    return res.json();
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
    const res = await fetch(`${API_BASE}/pedidos/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Falha ao atualizar status');
    return res.json();
  },

  async updatePaymentStatus(id: string, statusPagamento: PaymentStatus, formaPagamento?: string): Promise<Order> {
    const res = await fetch(`${API_BASE}/pedidos/${id}/pagamento`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statusPagamento, formaPagamento }),
    });
    if (!res.ok) throw new Error('Falha ao atualizar pagamento');
    return res.json();
  },

  async deleteOrder(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/pedidos/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Falha ao excluir pedido');
  },

  // Produção Cozinha
  async getKitchenProduction(periodo: string = 'hoje'): Promise<ProductionConsolidatedResponse> {
    const res = await fetch(`${API_BASE}/pedidos/cozinha/consolidado?periodo=${periodo}`);
    if (!res.ok) throw new Error('Falha ao obter lista de produção');
    return res.json();
  },

  // Estatísticas & Dashboard
  async getStats(): Promise<DashboardStats> {
    const res = await fetch(`${API_BASE}/estatisticas/resumo`);
    if (!res.ok) throw new Error('Falha ao buscar estatísticas');
    return res.json();
  },

  // Produtos
  async getProducts(params?: { categoria?: string; ativo?: string; search?: string }): Promise<Product[]> {
    const query = new URLSearchParams();
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.ativo) query.append('ativo', params.ativo);
    if (params?.search) query.append('search', params.search);

    const res = await fetch(`${API_BASE}/produtos?${query.toString()}`);
    if (!res.ok) throw new Error('Falha ao buscar produtos');
    return res.json();
  },

  async createProduct(data: Partial<Product>): Promise<Product> {
    const res = await fetch(`${API_BASE}/produtos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao cadastrar produto');
    return res.json();
  },

  async updateProduct(id: string, data: Partial<Product>): Promise<Product> {
    const res = await fetch(`${API_BASE}/produtos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao atualizar produto');
    return res.json();
  },

  async toggleProductActive(id: string): Promise<Product> {
    const res = await fetch(`${API_BASE}/produtos/${id}/toggle-ativo`, {
      method: 'PATCH',
    });
    if (!res.ok) throw new Error('Falha ao alterar status do produto');
    return res.json();
  },

  async deleteProduct(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/produtos/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao excluir produto');
    }
  },

  // Clientes
  async getClients(search?: string): Promise<Client[]> {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await fetch(`${API_BASE}/clientes${query}`);
    if (!res.ok) throw new Error('Falha ao buscar clientes');
    return res.json();
  },

  async getClientById(id: string): Promise<Client> {
    const res = await fetch(`${API_BASE}/clientes/${id}`);
    if (!res.ok) throw new Error('Falha ao buscar cliente');
    return res.json();
  },

  async createClient(data: Partial<Client>): Promise<Client> {
    const res = await fetch(`${API_BASE}/clientes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao criar cliente');
    return res.json();
  },

  async updateClient(id: string, data: Partial<Client>): Promise<Client> {
    const res = await fetch(`${API_BASE}/clientes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao atualizar cliente');
    return res.json();
  },

  // Configurações
  async getSettings(): Promise<StoreSettings> {
    const res = await fetch(`${API_BASE}/configuracoes`);
    if (!res.ok) throw new Error('Falha ao buscar configurações');
    return res.json();
  },

  async updateSettings(data: Partial<StoreSettings>): Promise<StoreSettings> {
    const res = await fetch(`${API_BASE}/configuracoes`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao salvar configurações');
    return res.json();
  },

  // Simulador de Pedido do Bot
  async simulateBotOrder(payload: any, apiKey: string): Promise<any> {
    const res = await fetch(`${API_BASE}/bot/pedidos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Falha ao simular pedido');
    }
    return res.json();
  },
};

// Formatadores Auxiliares pt-BR
export function formatCurrency(value: number | undefined | null): string {
  if (value === undefined || value === null) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatDateTime(dateStr: string | Date | undefined | null): string {
  if (!dateStr) return '--/--/---- --:--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '--/--/---- --:--';

  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const ano = d.getFullYear();
  const hora = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');

  return `${dia}/${mes}/${ano} ${hora}:${min}`;
}

export function formatDateShort(dateStr: string | Date | undefined | null): string {
  if (!dateStr) return '--/--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '--/--';

  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const hora = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');

  return `${dia}/${mes} às ${hora}:${min}`;
}

export function formatPhone(phone: string | undefined | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 13 && digits.startsWith('55')) {
    const ddd = digits.slice(2, 4);
    const num = digits.slice(4);
    return `+55 (${ddd}) ${num.slice(0, 5)}-${num.slice(5)}`;
  }
  return phone;
}
