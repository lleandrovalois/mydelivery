import {
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Client,
  Courier,
  PublicDeliveryInfo,
  PublicTrackingInfo,
  StoreSettings,
  PublicBranding,
  DashboardStats,
  ProductionConsolidatedResponse,
  AnalyticalReportData,
} from '../types/index.ts';

const API_BASE = '/api';

export interface WhatsAppStatus {
  connected: boolean;
  state: string;
  instance: string;
  configured: boolean;
  error?: string;
}

let onUnauthorizedCallback: (() => void) | null = null;
export function setUnauthorizedHandler(cb: () => void) {
  onUnauthorizedCallback = cb;
}

async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(input, {
    credentials: 'include',
    ...init,
  });
  if (res.status === 401 && !input.includes('/auth/') && onUnauthorizedCallback) {
    onUnauthorizedCallback();
  }
  return res;
}

export const api = {
  async getPublicBranding(): Promise<PublicBranding> {
    const res = await fetch(`${API_BASE}/public/branding`, { cache: 'no-store' });
    if (!res.ok) {
      return {
        nomeLoja: 'Gestão de Delivery',
        subtituloLoja: 'Gestão de Pedidos & Atendimento WhatsApp',
        nomeAtendenteBot: 'Ana',
        percentualSinal: 50,
      };
    }
    return res.json();
  },

  async getAuthMe(): Promise<{ authenticated: boolean; user: string | null }> {
    const res = await fetch(`${API_BASE}/auth/me`, { credentials: 'include', cache: 'no-store' });
    if (!res.ok) return { authenticated: false, user: null };
    return res.json();
  },

  async login(username: string, password: string): Promise<{ success: boolean; user: string }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Usuário ou senha incorretos.');
    }
    return data;
  },

  async logout(): Promise<void> {
    await fetch(`${API_BASE}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
  },

  async getOrders(params?: { status?: string; origem?: string; search?: string }): Promise<Order[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.origem) query.append('origem', params.origem);
    if (params?.search) query.append('search', params.search);

    const res = await apiFetch(`${API_BASE}/pedidos?${query.toString()}`);
    if (!res.ok) throw new Error('Falha ao buscar pedidos');
    return res.json();
  },

  async getOrderById(id: string): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}`);
    if (!res.ok) throw new Error('Falha ao buscar pedido');
    return res.json();
  },

  async createManualOrder(data: any): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao criar pedido');
    return res.json();
  },

  async updateOrder(id: string, data: any): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao atualizar pedido');
    }
    return res.json();
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Falha ao atualizar status');
    return res.json();
  },

  async updatePaymentStatus(
    id: string,
    statusPagamento: PaymentStatus,
    formaPagamento?: string
  ): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}/pagamento`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statusPagamento, formaPagamento }),
    });
    if (!res.ok) throw new Error('Falha ao atualizar pagamento');
    return res.json();
  },

  async cancelOrder(
    id: string,
    payload: { motivo?: string; chavePixEstorno?: string }
  ): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}/cancelar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao cancelar pedido');
    return data;
  },

  async updateOrderRefund(
    id: string,
    payload: { chavePixEstorno?: string; estornoObs?: string }
  ): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}/estorno`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao salvar dados de devolução');
    return data;
  },

  async confirmOrderRefund(
    id: string,
    payload?: { chavePixEstorno?: string; estornoObs?: string }
  ): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}/estorno/confirmar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao confirmar devolução');
    return data;
  },

  async deleteOrder(id: string): Promise<void> {
    const res = await apiFetch(`${API_BASE}/pedidos/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Falha ao excluir pedido');
  },

  async getKitchenProduction(periodo: string = 'hoje'): Promise<ProductionConsolidatedResponse> {
    const res = await apiFetch(`${API_BASE}/pedidos/cozinha/consolidado?periodo=${periodo}`);
    if (!res.ok) throw new Error('Falha ao obter lista de produção');
    return res.json();
  },

  async getStats(periodo: string = 'todos'): Promise<DashboardStats> {
    const res = await apiFetch(`${API_BASE}/estatisticas/resumo?periodo=${encodeURIComponent(periodo)}`);
    if (!res.ok) throw new Error('Falha ao buscar estatísticas');
    return res.json();
  },

  async getAnalyticalReport(params?: {
    periodo?: string;
    dataInicio?: string;
    dataFim?: string;
    status?: string;
    statusPagamento?: string;
    formaPagamento?: string;
    origem?: string;
    tipoEntrega?: string;
    search?: string;
  }): Promise<AnalyticalReportData> {
    const query = new URLSearchParams();
    if (params?.periodo) query.append('periodo', params.periodo);
    if (params?.dataInicio) query.append('dataInicio', params.dataInicio);
    if (params?.dataFim) query.append('dataFim', params.dataFim);
    if (params?.status && params.status !== 'ALL') query.append('status', params.status);
    if (params?.statusPagamento && params.statusPagamento !== 'ALL') {
      query.append('statusPagamento', params.statusPagamento);
    }
    if (params?.formaPagamento && params.formaPagamento !== 'ALL') {
      query.append('formaPagamento', params.formaPagamento);
    }
    if (params?.origem && params.origem !== 'ALL') query.append('origem', params.origem);
    if (params?.tipoEntrega && params.tipoEntrega !== 'ALL') query.append('tipoEntrega', params.tipoEntrega);
    if (params?.search) query.append('search', params.search);

    const res = await apiFetch(`${API_BASE}/estatisticas/relatorio-analitico?${query.toString()}`);
    if (!res.ok) throw new Error('Falha ao gerar relatório analítico');
    return res.json();
  },

  async getProducts(params?: { categoria?: string; ativo?: string; search?: string }): Promise<Product[]> {
    const query = new URLSearchParams();
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.ativo) query.append('ativo', params.ativo);
    if (params?.search) query.append('search', params.search);

    const res = await apiFetch(`${API_BASE}/produtos?${query.toString()}`);
    if (!res.ok) throw new Error('Falha ao buscar produtos');
    return res.json();
  },

  async createProduct(data: Partial<Product>): Promise<Product> {
    const res = await apiFetch(`${API_BASE}/produtos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao cadastrar produto');
    return res.json();
  },

  async updateProduct(id: string, data: Partial<Product>): Promise<Product> {
    const res = await apiFetch(`${API_BASE}/produtos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao atualizar produto');
    return res.json();
  },

  async toggleProductActive(id: string): Promise<Product> {
    const res = await apiFetch(`${API_BASE}/produtos/${id}/toggle-ativo`, {
      method: 'PATCH',
    });
    if (!res.ok) throw new Error('Falha ao alterar status do produto');
    return res.json();
  },

  async deleteProduct(id: string): Promise<void> {
    const res = await apiFetch(`${API_BASE}/produtos/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Falha ao excluir produto');
    }
  },

  async getClients(search?: string): Promise<Client[]> {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await apiFetch(`${API_BASE}/clientes${query}`);
    if (!res.ok) throw new Error('Falha ao buscar clientes');
    return res.json();
  },

  async toggleClientBotPause(id: string, minutos: number): Promise<Client> {
    const res = await apiFetch(`${API_BASE}/clientes/${id}/pausar-bot`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ minutos }),
    });
    if (!res.ok) throw new Error('Falha ao atualizar pausa do bot');
    return res.json();
  },

  async getSettings(): Promise<StoreSettings> {
    const res = await apiFetch(`${API_BASE}/configuracoes`);
    if (!res.ok) throw new Error('Falha ao buscar configurações');
    return res.json();
  },

  async updateSettings(data: any): Promise<StoreSettings> {
    const res = await apiFetch(`${API_BASE}/configuracoes`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Falha ao salvar configurações');
    return res.json();
  },

  async toggleGlobalBotPause(pausado: boolean, minutos?: number): Promise<StoreSettings> {
    const res = await apiFetch(`${API_BASE}/configuracoes/bot-pausa-global`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pausado, minutos }),
    });
    if (!res.ok) throw new Error('Falha ao alterar pausa global do bot');
    return res.json();
  },

  async getWhatsAppStatus(): Promise<WhatsAppStatus> {
    const res = await apiFetch(`${API_BASE}/configuracoes/whatsapp-status`);
    if (!res.ok) {
      return { connected: false, state: 'error', instance: 'doceria-bot', configured: true };
    }
    return res.json();
  },

  async simulateBotOrder(payload: any): Promise<any> {
    const res = await apiFetch(`${API_BASE}/pedidos/simular-bot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Falha ao simular pedido');
    }
    return res.json();
  },

  async getCouriers(): Promise<Courier[]> {
    const res = await apiFetch(`${API_BASE}/entregadores`);
    if (!res.ok) throw new Error('Falha ao buscar entregadores');
    return res.json();
  },

  async createCourier(nome: string, telefone: string): Promise<Courier> {
    const res = await apiFetch(`${API_BASE}/entregadores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, telefone }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao cadastrar entregador');
    return data;
  },

  async deleteCourier(id: string): Promise<void> {
    const res = await apiFetch(`${API_BASE}/entregadores/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Falha ao remover entregador');
  },

  async dispatchOrder(
    orderId: string,
    payload: { entregadorId?: string; telefoneEntregador?: string; enviarWhatsApp?: boolean }
  ): Promise<{ pedido: Order; deliveryLink: string; whatsappEnviado: boolean; whatsappMotivo?: string }> {
    const res = await apiFetch(`${API_BASE}/pedidos/${orderId}/despachar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao despachar pedido');
    return data;
  },

  async notifyOrderIncidentCustomer(orderId: string, mensagem?: string): Promise<{ success: boolean; pedido: Order }> {
    const res = await apiFetch(`${API_BASE}/pedidos/${orderId}/ocorrencia/notificar-cliente`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensagem }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao avisar cliente');
    return data;
  },

  async resolveOrderIncident(orderId: string): Promise<Order> {
    const res = await apiFetch(`${API_BASE}/pedidos/${orderId}/ocorrencia/resolver`, {
      method: 'PATCH',
    });
    if (!res.ok) throw new Error('Falha ao resolver ocorrência');
    return res.json();
  },

  async getPublicDelivery(token: string): Promise<PublicDeliveryInfo> {
    const res = await fetch(`${API_BASE}/entrega/${encodeURIComponent(token)}`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Link de entrega inválido ou expirado.');
    return data;
  },

  async completePublicDelivery(token: string, observacao?: string): Promise<{ success: boolean; mensagem: string }> {
    const res = await fetch(`${API_BASE}/entrega/${encodeURIComponent(token)}/concluir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ observacao }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao confirmar entrega');
    return data;
  },

  async reportPublicDeliveryIncident(
    token: string,
    motivo: string,
    observacao?: string
  ): Promise<{ success: boolean; mensagem: string }> {
    const res = await fetch(`${API_BASE}/entrega/${encodeURIComponent(token)}/ocorrencia`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ motivo, observacao }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao reportar ocorrência');
    return data;
  },

  async updatePublicDeliveryLocation(
    token: string,
    lat: number,
    lng: number
  ): Promise<{ success: boolean; updatedAt: string }> {
    const res = await fetch(`${API_BASE}/entrega/${encodeURIComponent(token)}/localizacao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Falha ao enviar localização');
    return data;
  },

  async getPublicTracking(token: string): Promise<PublicTrackingInfo> {
    const res = await fetch(`${API_BASE}/acompanhar/${encodeURIComponent(token)}`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Link de acompanhamento inválido.');
    return data;
  },
};

export function formatWhatsAppNumber(raw: string | undefined | null): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (!digits.startsWith('55') && digits.length <= 11) {
    digits = `55${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string | undefined | null, text?: string): string {
  const num = formatWhatsAppNumber(phone);
  return text ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : `https://wa.me/${num}`;
}

export function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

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
  if (digits.length === 12 && digits.startsWith('55')) {
    const ddd = digits.slice(2, 4);
    const num = digits.slice(4);
    return `+55 (${ddd}) ${num.slice(0, 4)}-${num.slice(4)}`;
  }
  return phone;
}
