export interface Product {
  id: string;
  nome: string;
  categoria: string;
  unidade: string;
  preco: number;
  descricao?: string | null;
  ativo: boolean;
  imagemUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Client {
  id: string;
  nome: string;
  telefone: string;
  endereco?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    orders: number;
  };
  orders?: Order[];
}

export interface OrderItem {
  id?: string;
  pedidoId?: string;
  produtoId?: string | null;
  nomeProduto: string;
  unidade: string;
  precoUnitario: number;
  quantidade: number;
  subtotal: number;
  observacao?: string | null;
  produto?: Product;
}

export type OrderStatus =
  | 'NOVO_ORCAMENTO'
  | 'CONFIRMADO'
  | 'EM_PRODUCAO'
  | 'PRONTO_ENTREGA'
  | 'CONCLUIDO'
  | 'CANCELADO';

export type PaymentStatus = 'PENDENTE' | 'SINAL_PAGO' | 'PAGO_INTEGRAL';

export interface Order {
  id: string;
  numero: string;
  clienteId: string;
  cliente: Client;
  status: OrderStatus;
  origem: 'WHATSAPP_BOT' | 'MANUAL';
  tipoEntrega: 'ENTREGA' | 'RETIRADA';
  dataHoraEntrega: string;
  taxaEntrega: number;
  subtotal: number;
  total: number;
  formaPagamento: 'PIX' | 'CARTAO' | 'DINHEIRO';
  statusPagamento: PaymentStatus;
  valorSinal: number;
  observacoesGerais?: string | null;
  itens: OrderItem[];
  createdAt: string;
  updatedAt: string;
  isUrgente24h?: boolean;
  isAtrasado?: boolean;
}

export interface StoreSettings {
  id: string;
  nomeLoja: string;
  telefoneLoja: string;
  chavePix: string;
  taxaEntregaPadrao: number;
  evolutionApiUrl?: string | null;
  evolutionApiKey?: string | null;
  evolutionInstance?: string | null;
  notificarWhatsAppStatus: boolean;
  botApiKey: string;
  updatedAt?: string;
}

export interface DashboardStats {
  kpis: {
    faturamentoTotal: number;
    faturamentoHoje: number;
    pedidosHoje: number;
    pendentesSinal: number;
    emProducao: number;
    ticketMedio: number;
    totalPedidos: number;
  };
  contagemStatus: Record<string, number>;
  contagemOrigem: {
    WHATSAPP_BOT: number;
    MANUAL: number;
  };
  proximasEntregas: Order[];
}

export interface ProductionConsolidatedItem {
  nomeProduto: string;
  unidade: string;
  quantidadeTotal: number;
  pedidosRef: {
    pedidoNumero: string;
    clienteNome: string;
    quantidade: number;
    dataHoraEntrega: string;
    observacao?: string | null;
  }[];
}

export interface ProductionConsolidatedResponse {
  periodo: string;
  totalPedidosEnvolvidos: number;
  dataInicio: string;
  dataFim: string;
  itensConsolidados: ProductionConsolidatedItem[];
  pedidos: Order[];
}
