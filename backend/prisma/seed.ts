import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando seed do banco de dados...');

  // 1. Configurações da Loja
  await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      nomeLoja: 'Doceria & Salgateria Sabor Real',
      telefoneLoja: '5511987654321',
      chavePix: 'contato@saborreal.com.br',
      taxaEntregaPadrao: 12.0,
      botApiKey: 'doceria_secret_bot_key_2026',
      notificarWhatsAppStatus: true,
      evolutionApiUrl: 'http://localhost:8080',
      evolutionApiKey: 'B6D711FCDE4D4FD59365441E0C3FF4CC',
      evolutionInstance: 'doceria-bot',
    },
  });

  // Limpar tabelas caso existam dados anteriores
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.product.deleteMany();
  await prisma.client.deleteMany();

  // 2. Produtos do Catálogo
  const produtos = [
    // Salgados Fritos
    {
      nome: 'Coxinha Cremosa de Frango com Catupiry',
      categoria: 'Salgados Fritos',
      unidade: 'Cento',
      preco: 120.0,
      descricao: 'Massa artesanal fininha de batata, recheio farto de frango desfiado temperado com Catupiry original.',
      ativo: true,
    },
    {
      nome: 'Meio Cento Coxinha de Frango com Catupiry',
      categoria: 'Salgados Fritos',
      unidade: 'Meio Cento',
      preco: 65.0,
      descricao: '50 unidades da nossa consagrada coxinha cremosa de frango com Catupiry.',
      ativo: true,
    },
    {
      nome: 'Kibe Artesanal com Hortelã e Queijo',
      categoria: 'Salgados Fritos',
      unidade: 'Cento',
      preco: 125.0,
      descricao: 'Carne bovina de primeira moída na hora, trigo especial, folhas de hortelã fresca e recheio de queijo derretido.',
      ativo: true,
    },
    {
      nome: 'Bolinha de Queijo com Alho-Poró',
      categoria: 'Salgados Fritos',
      unidade: 'Cento',
      preco: 115.0,
      descricao: 'Crocante por fora e puxa queijo irresistível por dentro com toque suave de alho-poró refogado.',
      ativo: true,
    },
    {
      nome: 'Risoles de Carne Seca com Requeijão',
      categoria: 'Salgados Fritos',
      unidade: 'Cento',
      preco: 130.0,
      descricao: 'Carne seca desfiada e dessalgada lentamente com tempero da casa e requeijão cremoso.',
      ativo: true,
    },

    // Salgados Assados
    {
      nome: 'Empadinha Artesanal de Palmito Cremoso',
      categoria: 'Salgados Assados',
      unidade: 'Cento',
      preco: 135.0,
      descricao: 'Massa podre que derrete na boca com recheio cremoso e generoso de palmito nobre.',
      ativo: true,
    },
    {
      nome: 'Esfiha Fechada de Carne com Especiarias',
      categoria: 'Salgados Assados',
      unidade: 'Cento',
      preco: 125.0,
      descricao: 'Massa levinha e fofa, carne moída temperada com limão siciliano, cebola e toque de pimenta síria.',
      ativo: true,
    },
    {
      nome: 'Mini Quiche Lorraine com Bacon e Queijo Gruyère',
      categoria: 'Salgados Assados',
      unidade: 'Cento',
      preco: 145.0,
      descricao: 'Mini quiches folhadas com creme de leite fresco, ovos caipiras, bacon dourado e queijo nobre.',
      ativo: true,
    },

    // Doces Tradicionais
    {
      nome: 'Brigadeiro Gourmet Belga 54%',
      categoria: 'Doces Tradicionais',
      unidade: 'Cento',
      preco: 140.0,
      descricao: 'Feito com cacau 100% puro e confeitos Callebaut de chocolate belga ao leite.',
      ativo: true,
    },
    {
      nome: 'Meio Cento Brigadeiro Gourmet Belga',
      categoria: 'Doces Tradicionais',
      unidade: 'Meio Cento',
      preco: 75.0,
      descricao: '50 unidades do legítimo brigadeiro belga macio e aveludado.',
      ativo: true,
    },
    {
      nome: 'Beijinho de Coco Fresco Tostado',
      categoria: 'Doces Tradicionais',
      unidade: 'Cento',
      preco: 125.0,
      descricao: 'Leite condensado de primeira qualidade cozido em ponto de enrolar com lascas de coco fresco levemente dourado.',
      ativo: true,
    },
    {
      nome: 'Dois Amores (Brigadeiro Belga e Leite Ninho)',
      categoria: 'Doces Tradicionais',
      unidade: 'Cento',
      preco: 135.0,
      descricao: 'O encontro perfeito da doçura do brigadeiro tradicional com o requinte do brigadeiro de Ninho.',
      ativo: true,
    },
    {
      nome: 'Mini Churros com Doce de Leite Havanna',
      categoria: 'Doces Tradicionais',
      unidade: 'Cento',
      preco: 145.0,
      descricao: 'Fritinhos na hora, polvilhados no açúcar com canela e recheados com doce de leite argentino.',
      ativo: true,
    },

    // Bolos & Tortas
    {
      nome: 'Bolo Vulcão Ninho com Nutella Pura',
      categoria: 'Bolos/Tortas',
      unidade: 'Unidade',
      preco: 95.0,
      descricao: 'Bolo fofinho de chocolate cacau 50%, cascata vulcão de brigadeiro cremoso de Leite Ninho e farta Nutella original (aprox. 1.8kg).',
      ativo: true,
    },
    {
      nome: 'Torta Holandesa Cremosa',
      categoria: 'Bolos/Tortas',
      unidade: 'Unidade',
      preco: 110.0,
      descricao: 'Base crocante de biscoitos Calypso com creme suave holandês e cobertura ganache brilhante de chocolate meio amargo.',
      ativo: true,
    },
    {
      nome: 'Bolo Red Velvet com Cream Cheese e Frutas Vermelhas',
      categoria: 'Bolos/Tortas',
      unidade: 'Unidade',
      preco: 130.0,
      descricao: 'Massa aveludada vermelha rubi, recheio aveludado de frosting de cream cheese artesanal e geleia caseira de frutas vermelhas.',
      ativo: true,
    },

    // Kits Festa
    {
      nome: 'Kit Festa Prime (30 Pessoas)',
      categoria: 'Kits Festa',
      unidade: 'Unidade',
      preco: 380.0,
      descricao: 'Combo perfeito: 100 salgados fritos sortidos, 50 salgados assados, 60 brigadeiros gourmet, 1 Bolo Vulcão Ninho com Nutella (2.2kg) e 2 Coca-Colas 2L.',
      ativo: true,
    },
    {
      nome: 'Kit Festa Prático (15 Pessoas)',
      categoria: 'Kits Festa',
      unidade: 'Unidade',
      preco: 220.0,
      descricao: '50 salgados fritos variados, 30 brigadeiros belgas, 1 Bolo Vulcão de Ninho (1.2kg) e 1 Coca-Cola 2L.',
      ativo: true,
    },

    // Bebidas
    {
      nome: 'Refrigerante Coca-Cola Original 2L',
      categoria: 'Bebidas',
      unidade: 'Unidade',
      preco: 14.0,
      descricao: 'Garrafa PET 2 Litros gelada.',
      ativo: true,
    },
    {
      nome: 'Suco Natural de Laranja Integral 1L',
      categoria: 'Bebidas',
      unidade: 'Unidade',
      preco: 16.0,
      descricao: 'Suco 100% natural, sem adição de açúcar ou conservantes.',
      ativo: true,
    },
  ];

  const produtosCriados: any[] = [];
  for (const prod of produtos) {
    const p = await prisma.product.create({ data: prod });
    produtosCriados.push(p);
  }

  // 3. Clientes
  const cliente1 = await prisma.client.create({
    data: {
      nome: 'Juliana Mendes',
      telefone: '5511988887777',
      endereco: 'Alameda dos Anapurus, 1250, Apto 82',
      bairro: 'Moema',
      cidade: 'São Paulo - SP',
    },
  });

  const cliente2 = await prisma.client.create({
    data: {
      nome: 'Rodrigo Albuquerque',
      telefone: '5511977776666',
      endereco: 'Rua Bela Cintra, 890',
      bairro: 'Consolação',
      cidade: 'São Paulo - SP',
    },
  });

  const cliente3 = await prisma.client.create({
    data: {
      nome: 'Mariana Costa',
      telefone: '5511999995555',
      endereco: 'Av. Nova Cantareira, 450',
      bairro: 'Santana',
      cidade: 'São Paulo - SP',
    },
  });

  const cliente4 = await prisma.client.create({
    data: {
      nome: 'Carlos Eduardo Silva',
      telefone: '5511966664444',
      endereco: 'Rua Cerro Corá, 1420',
      bairro: 'Alto da Lapa',
      cidade: 'São Paulo - SP',
    },
  });

  // 4. Pedidos de Exemplo (4 pedidos em estágios diferentes do Kanban)
  const amanha = new Date();
  amanha.setDate(amanha.getDate() + 1);
  amanha.setHours(15, 0, 0, 0);

  const amanhaTarde = new Date();
  amanhaTarde.setDate(amanhaTarde.getDate() + 1);
  amanhaTarde.setHours(18, 30, 0, 0);

  const hojeFinalTarde = new Date();
  hojeFinalTarde.setHours(17, 0, 0, 0);

  const hojeTarde = new Date();
  hojeTarde.setHours(16, 30, 0, 0);

  // Pedido #001: Bot WhatsApp, NOVO_ORCAMENTO (Aguardando conferência do sinal de 50%)
  const pCoxinha = produtosCriados.find((p) => p.nome.includes('Coxinha Cremosa'));
  const pBrigadeiro = produtosCriados.find((p) => p.nome.includes('Brigadeiro Gourmet Belga'));
  const pBoloVulcao = produtosCriados.find((p) => p.nome.includes('Bolo Vulcão Ninho'));

  const pedido1Subtotal = (pCoxinha?.preco || 120) + (pBrigadeiro?.preco || 140) + (pBoloVulcao?.preco || 95);
  const pedido1Taxa = 15.0;
  const pedido1Total = pedido1Subtotal + pedido1Taxa;

  await prisma.order.create({
    data: {
      numero: '#001',
      clienteId: cliente1.id,
      status: 'NOVO_ORCAMENTO',
      origem: 'WHATSAPP_BOT',
      tipoEntrega: 'ENTREGA',
      dataHoraEntrega: amanha,
      taxaEntrega: pedido1Taxa,
      subtotal: pedido1Subtotal,
      total: pedido1Total,
      formaPagamento: 'PIX',
      statusPagamento: 'PENDENTE',
      valorSinal: Math.round((pedido1Total * 0.5) * 100) / 100,
      observacoesGerais: 'Cliente pediu para entregar na portaria caso não atenda o interfone. Aniversário de 5 anos.',
      itens: {
        create: [
          {
            produtoId: pCoxinha?.id,
            nomeProduto: pCoxinha?.nome || 'Coxinha Cremosa',
            unidade: 'Cento',
            precoUnitario: pCoxinha?.preco || 120,
            quantidade: 1,
            subtotal: pCoxinha?.preco || 120,
            observacao: 'Fritar bem douradinha',
          },
          {
            produtoId: pBrigadeiro?.id,
            nomeProduto: pBrigadeiro?.nome || 'Brigadeiro Belga',
            unidade: 'Cento',
            precoUnitario: pBrigadeiro?.preco || 140,
            quantidade: 1,
            subtotal: pBrigadeiro?.preco || 140,
            observacao: 'Em forminhas pretas com dourado',
          },
          {
            produtoId: pBoloVulcao?.id,
            nomeProduto: pBoloVulcao?.nome || 'Bolo Vulcão Ninho com Nutella',
            unidade: 'Unidade',
            precoUnitario: pBoloVulcao?.preco || 95,
            quantidade: 1,
            subtotal: pBoloVulcao?.preco || 95,
            observacao: 'Escrever topo "Parabéns Theo"',
          },
        ],
      },
    },
  });

  // Pedido #002: Bot WhatsApp, CONFIRMADO (Sinal 50% pago, agendado)
  const pKitFesta = produtosCriados.find((p) => p.nome.includes('Kit Festa Prime'));
  const pedido2Subtotal = pKitFesta?.preco || 380;
  const pedido2Taxa = 15.0;
  const pedido2Total = pedido2Subtotal + pedido2Taxa;

  await prisma.order.create({
    data: {
      numero: '#002',
      clienteId: cliente2.id,
      status: 'CONFIRMADO',
      origem: 'WHATSAPP_BOT',
      tipoEntrega: 'ENTREGA',
      dataHoraEntrega: amanhaTarde,
      taxaEntrega: pedido2Taxa,
      subtotal: pedido2Subtotal,
      total: pedido2Total,
      formaPagamento: 'PIX',
      statusPagamento: 'SINAL_PAGO',
      valorSinal: Math.round((pedido2Total * 0.5) * 100) / 100,
      observacoesGerais: 'Comprovante do Pix de R$ 197,50 já validado pelo atendente.',
      itens: {
        create: [
          {
            produtoId: pKitFesta?.id,
            nomeProduto: pKitFesta?.nome || 'Kit Festa Prime',
            unidade: 'Unidade',
            precoUnitario: pKitFesta?.preco || 380,
            quantidade: 1,
            subtotal: pKitFesta?.preco || 380,
            observacao: 'Dividir os salgados: 50 coxinhas, 50 bolinhas de queijo, 50 esfihas',
          },
        ],
      },
    },
  });

  // Pedido #003: Manual, EM_PRODUCAO (Na cozinha)
  const pBolinha = produtosCriados.find((p) => p.nome.includes('Bolinha de Queijo'));
  const pBeijinho = produtosCriados.find((p) => p.nome.includes('Beijinho de Coco'));
  const pTorta = produtosCriados.find((p) => p.nome.includes('Torta Holandesa'));

  const pedido3Subtotal = (pBolinha?.preco || 115) + (pBeijinho?.preco || 125) + (pTorta?.preco || 110);
  const pedido3Taxa = 0; // Retirada
  const pedido3Total = pedido3Subtotal + pedido3Taxa;

  await prisma.order.create({
    data: {
      numero: '#003',
      clienteId: cliente3.id,
      status: 'EM_PRODUCAO',
      origem: 'MANUAL',
      tipoEntrega: 'RETIRADA',
      dataHoraEntrega: hojeFinalTarde,
      taxaEntrega: 0,
      subtotal: pedido3Subtotal,
      total: pedido3Total,
      formaPagamento: 'CARTAO',
      statusPagamento: 'SINAL_PAGO',
      valorSinal: Math.round((pedido3Total * 0.5) * 100) / 100,
      observacoesGerais: 'Cliente vai retirar pessoalmente às 17h. Manter torta no freezer até a saída.',
      itens: {
        create: [
          {
            produtoId: pBolinha?.id,
            nomeProduto: pBolinha?.nome || 'Bolinha de Queijo com Alho-Poró',
            unidade: 'Cento',
            precoUnitario: pBolinha?.preco || 115,
            quantidade: 1,
            subtotal: pBolinha?.preco || 115,
            observacao: 'Fritura recente para sair quentinho',
          },
          {
            produtoId: pBeijinho?.id,
            nomeProduto: pBeijinho?.nome || 'Beijinho de Coco Fresco',
            unidade: 'Cento',
            precoUnitario: pBeijinho?.preco || 125,
            quantidade: 1,
            subtotal: pBeijinho?.preco || 125,
            observacao: 'Cravo em todos os docinhos',
          },
          {
            produtoId: pTorta?.id,
            nomeProduto: pTorta?.nome || 'Torta Holandesa Cremosa',
            unidade: 'Unidade',
            precoUnitario: pTorta?.preco || 110,
            quantidade: 1,
            subtotal: pTorta?.preco || 110,
            observacao: 'Embalar na caixa reforçada com fita decorativa',
          },
        ],
      },
    },
  });

  // Pedido #004: Bot WhatsApp, PRONTO_ENTREGA (Pronto / Saiu para Entrega)
  const pQuiche = produtosCriados.find((p) => p.nome.includes('Mini Quiche Lorraine'));
  const pRedVelvet = produtosCriados.find((p) => p.nome.includes('Bolo Red Velvet'));
  const pedido4Subtotal = (pQuiche?.preco || 145) + (pRedVelvet?.preco || 130);
  const pedido4Taxa = 10.0;
  const pedido4Total = pedido4Subtotal + pedido4Taxa;

  await prisma.order.create({
    data: {
      numero: '#004',
      clienteId: cliente4.id,
      status: 'PRONTO_ENTREGA',
      origem: 'WHATSAPP_BOT',
      tipoEntrega: 'ENTREGA',
      dataHoraEntrega: hojeTarde,
      taxaEntrega: pedido4Taxa,
      subtotal: pedido4Subtotal,
      total: pedido4Total,
      formaPagamento: 'PIX',
      statusPagamento: 'PAGO_INTEGRAL',
      valorSinal: Math.round((pedido4Total * 0.5) * 100) / 100,
      observacoesGerais: 'Pedido 100% quitado via Pix. Motoboy saindo com bolsa térmica.',
      itens: {
        create: [
          {
            produtoId: pQuiche?.id,
            nomeProduto: pQuiche?.nome || 'Mini Quiche Lorraine',
            unidade: 'Cento',
            precoUnitario: pQuiche?.preco || 145,
            quantidade: 1,
            subtotal: pQuiche?.preco || 145,
          },
          {
            produtoId: pRedVelvet?.id,
            nomeProduto: pRedVelvet?.nome || 'Bolo Red Velvet',
            unidade: 'Unidade',
            precoUnitario: pRedVelvet?.preco || 130,
            quantidade: 1,
            subtotal: pRedVelvet?.preco || 130,
            observacao: 'Adicionar velinha de aniversário',
          },
        ],
      },
    },
  });

  console.log('Seed finalizado com sucesso!');
  console.log(`- ${produtosCriados.length} produtos cadastrados`);
  console.log(`- 4 clientes cadastrados`);
  console.log(`- 4 pedidos de exemplo criados (#001 a #004)`);
}

main()
  .catch((e) => {
    console.error('Erro ao executar seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
