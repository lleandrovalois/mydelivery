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

export interface ClientAddress {
  id: string;
  clienteId?: string;
  endereco: string;
  lastUsedAt: string;
  createdAt?: string;
}

export interface Client {
  id: string;
  nome: string;
  telefone: string;
  endereco?: string | null;
  enderecos?: ClientAddress[];
  bairro?: string | null;
  cidade?: string | null;
  botPausedUntil?: string | null;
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
  | 'AGUARDANDO_ESTORNO'
  | 'CANCELADO';

export type PaymentStatus =
  | 'PENDENTE'
  | 'SINAL_PAGO'
  | 'PAGO_INTEGRAL'
  | 'ESTORNO_PENDENTE'
  | 'ESTORNADO';

export interface Courier {
  id: string;
  nome: string;
  telefone: string;
  ativo: boolean;
  createdAt?: string;
}

export interface PublicDeliveryInfo {
  id: string;
  numero: string;
  status: OrderStatus;
  tipoEntrega: 'ENTREGA' | 'RETIRADA';
  enderecoEntrega: string;
  dataHoraEntrega: string;
  total: number;
  valorSinal: number;
  statusPagamento: PaymentStatus;
  formaPagamento: 'PIX' | 'CARTAO' | 'DINHEIRO';
  valorACobrar: number;
  observacoesGerais?: string | null;
  cliente: {
    nome: string;
    telefone: string;
  };
  entregador?: { nome: string } | null;
  itens: {
    nomeProduto: string;
    unidade: string;
    quantidade: number;
    observacao?: string | null;
  }[];
  despachadoEm?: string | null;
  entregueEm?: string | null;
  ocorrencia?: {
    motivo: string;
    observacao?: string | null;
    em?: string | null;
    resolvida: boolean;
  } | null;
  loja: {
    nomeLoja: string;
    telefoneLoja: string;
  };
}

export interface PublicTrackingInfo {
  numero: string;
  status: OrderStatus;
  tipoEntrega: 'ENTREGA' | 'RETIRADA';
  enderecoEntrega?: string | null;
  dataHoraEntrega: string;
  despachadoEm?: string | null;
  entregueEm?: string | null;
  createdAt: string;
  updatedAt: string;
  subtotal: number;
  taxaEntrega: number;
  total: number;
  valorSinal: number;
  formaPagamento: 'PIX' | 'CARTAO' | 'DINHEIRO';
  statusPagamento: PaymentStatus;
  valorDevolucao?: number;
  temChavePixEstorno?: boolean;
  estornadoEm?: string | null;
  canceladoEm?: string | null;
  clientePrimeiroNome: string;
  entregadorPrimeiroNome?: string | null;
  localizacaoEntregador?: {
    lat: number;
    lng: number;
    updatedAt?: string | null;
  } | null;
  itens: {
    nomeProduto: string;
    unidade: string;
    quantidade: number;
    subtotal: number;
  }[];
  loja: {
    nomeLoja: string;
    subtituloLoja: string;
    telefoneLoja: string;
    percentualSinal: number;
    chavePix: string;
  };
}

export interface Order {
  id: string;
  numero: string;
  clienteId: string;
  cliente: Client;
  status: OrderStatus;
  origem: 'WHATSAPP_BOT' | 'MANUAL';
  tipoEntrega: 'ENTREGA' | 'RETIRADA';
  enderecoEntrega?: string | null;
  dataHoraEntrega: string;
  taxaEntrega: number;
  subtotal: number;
  total: number;
  formaPagamento: 'PIX' | 'CARTAO' | 'DINHEIRO';
  statusPagamento: PaymentStatus;
  valorSinal: number;
  observacoesGerais?: string | null;
  entregadorId?: string | null;
  entregador?: Courier | null;
  deliveryToken?: string | null;
  deliveryTokenExp?: string | null;
  trackingToken?: string | null;
  despachadoEm?: string | null;
  entregueEm?: string | null;
  ocorrenciaMotivo?: string | null;
  ocorrenciaObs?: string | null;
  ocorrenciaEm?: string | null;
  ocorrenciaResolvida?: boolean;
  canceladoEm?: string | null;
  motivoCancelamento?: string | null;
  canceladoPor?: string | null;
  statusAnteriorCancelamento?: string | null;
  valorDevolucao?: number;
  chavePixEstorno?: string | null;
  estornadoEm?: string | null;
  estornoObs?: string | null;
  itens: OrderItem[];
  createdAt: string;
  updatedAt: string;
  isUrgente24h?: boolean;
  isAtrasado?: boolean;
}

export interface BairroTaxa {
  bairro: string;
  taxa: number;
}

export interface PublicBranding {
  nomeLoja: string;
  subtituloLoja: string;
  nomeAtendenteBot: string;
  percentualSinal: number;
}

export interface StoreSettings {
  id: string;
  nomeLoja: string;
  subtituloLoja: string;
  nomeAtendenteBot: string;
  telefoneLoja: string;
  chavePix: string;
  bancoPix?: string | null;
  taxaEntregaPadrao: number;
  percentualSinal: number;
  taxasPorBairro?: string | null;
  taxasPorBairroParsed?: BairroTaxa[];
  horarioFuncionamento?: string | null;
  antecedenciaMinimaHoras: number;
  mensagemBoasVindasBot?: string | null;
  permitirSimulador: boolean;
  evolutionApiUrl?: string | null;
  evolutionApiKey?: string | null;
  evolutionApiKeyMasked?: string;
  hasEvolutionApiKey?: boolean;
  evolutionInstance?: string | null;
  notificarWhatsAppStatus: boolean;
  botPausadoGlobal?: boolean;
  botPausadoAte?: string | null;
  botPausadoAtivo?: boolean;
  botApiKey?: string;
  botApiKeyMasked?: string;
  hasBotApiKey?: boolean;
  updatedAt?: string;
}

export interface DashboardStats {
  kpis: {
    faturamentoTotal: number;
    faturamentoHoje: number;
    valorRecebido?: number;
    valorAReceber?: number;
    valorOrcamentosPendentes?: number;
    pedidosHoje: number;
    pendentesSinal: number;
    emProducao: number;
    aguardandoEstorno?: number;
    valorAguardandoEstorno?: number;
    totalEstornado?: number;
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

export interface AnalyticalTransaction extends Order {
  financeiro: {
    isValido: boolean;
    valorBruto: number;
    valorRecebido: number;
    valorAReceber: number;
    valorEstornoPendente: number;
    valorEstornado: number;
    valorLiquidoCaixa: number;
  };
}

export interface AnalyticalReportData {
  geradoEm: string;
  filtros: {
    periodo: string;
    dataInicio: string | null;
    dataFim: string | null;
    status: string;
    statusPagamento: string;
    formaPagamento: string;
    origem: string;
    tipoEntrega: string;
    search: string;
  };
  resumo: {
    totalTransacoes: number;
    pedidosValidos: number;
    pedidosConcluidos: number;
    pedidosCancelados: number;
    pedidosAguardandoEstorno: number;
    orcamentosAbertos: number;
    faturamentoBruto: number;
    subtotalProdutos: number;
    totalTaxasEntrega: number;
    valorOrcamentosAbertos: number;
    totalEntradasRecebidas: number;
    totalAReceber: number;
    totalEstornosPendentes: number;
    totalEstornado: number;
    receitaLiquidaCaixa: number;
    receitaLiquidaDisponivel: number;
    ticketMedio: number;
    taxaCancelamento: number;
  };
  porFormaPagamento: {
    forma: string;
    quantidade: number;
    faturamentoBruto: number;
    recebido: number;
    estornado: number;
    estornoPendente: number;
    liquido: number;
    percentual: number;
  }[];
  porStatus: {
    status: OrderStatus;
    quantidade: number;
    valorTotal: number;
    valorDevolucao: number;
  }[];
  porOrigem: {
    origem: string;
    quantidade: number;
    pedidosValidos: number;
    faturamentoBruto: number;
    recebido: number;
    percentual: number;
  }[];
  porTipoEntrega: {
    tipoEntrega: string;
    quantidade: number;
    faturamentoBruto: number;
    totalTaxas: number;
  }[];
  evolucaoDiaria: {
    data: string;
    label: string;
    totalPedidos: number;
    pedidosValidos: number;
    cancelados: number;
    faturamentoBruto: number;
    recebido: number;
    estornado: number;
    estornoPendente: number;
    liquido: number;
  }[];
  rankingProdutos: {
    nomeProduto: string;
    unidade: string;
    quantidadeTotal: number;
    pedidosCount: number;
    faturamento: number;
    percentual: number;
  }[];
  rankingClientes: {
    clienteId: string;
    nome: string;
    telefone: string;
    pedidosValidos: number;
    faturamentoTotal: number;
    ticketMedio: number;
  }[];
  transacoes: AnalyticalTransaction[];
}
