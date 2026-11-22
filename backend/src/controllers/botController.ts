import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { sseService } from '../services/sseService.js';

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits;
}

export const botController = {
  /**
   * GET /api/bot/catalogo
   * Retorna apenas os produtos com status ativo = true, agrupados por categoria
   */
  async getCatalogo(req: Request, res: Response) {
    try {
      const produtos = await prisma.product.findMany({
        where: { ativo: true },
        orderBy: [{ categoria: 'asc' }, { nome: 'asc' }],
      });

      // Agrupar por categoria
      const categoriasMap: Record<string, any[]> = {};
      produtos.forEach((prod) => {
        if (!categoriasMap[prod.categoria]) {
          categoriasMap[prod.categoria] = [];
        }
        categoriasMap[prod.categoria].push({
          id: prod.id,
          nome: prod.nome,
          categoria: prod.categoria,
          unidade: prod.unidade,
          preco: prod.preco,
          descricao: prod.descricao,
        });
      });

      const catalogoAgrupado = Object.keys(categoriasMap).map((cat) => ({
        categoria: cat,
        itens: categoriasMap[cat],
      }));

      return res.json({
        totalProdutos: produtos.length,
        categorias: catalogoAgrupado,
        produtos, // Também lista plana para fácil busca
      });
    } catch (error) {
      console.error('Erro ao buscar catálogo do bot:', error);
      return res.status(500).json({ error: 'Erro ao consultar catálogo' });
    }
  },

  /**
   * GET /api/bot/cliente/:telefone
   * Consulta cliente por telefone normalizado
   */
  async getCliente(req: Request, res: Response) {
    try {
      const { telefone } = req.params;
      if (!telefone) {
        return res.status(400).json({ error: 'Telefone é obrigatório' });
      }

      const cleanPhone = normalizePhone(telefone);
      // Tenta achar com ou sem código 55
      const phoneWithoutCountry = cleanPhone.startsWith('55') ? cleanPhone.slice(2) : cleanPhone;
      const phoneWithCountry = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;

      const client = await prisma.client.findFirst({
        where: {
          OR: [
            { telefone: cleanPhone },
            { telefone: phoneWithoutCountry },
            { telefone: phoneWithCountry },
          ],
        },
        include: {
          orders: {
            orderBy: { createdAt: 'desc' },
            take: 3,
            select: {
              id: true,
              numero: true,
              status: true,
              total: true,
              createdAt: true,
            },
          },
        },
      });

      if (!client) {
        return res.json({
          existe: false,
          mensagem: 'Cliente não encontrado',
        });
      }

      return res.json({
        existe: true,
        cliente: {
          id: client.id,
          nome: client.nome,
          telefone: client.telefone,
          ultimoEndereco: client.endereco,
          bairro: client.bairro,
          cidade: client.cidade,
          totalPedidos: client.orders.length,
          ultimosPedidos: client.orders,
        },
      });
    } catch (error) {
      console.error('Erro ao buscar cliente do bot:', error);
      return res.status(500).json({ error: 'Erro ao consultar cliente' });
    }
  },

  /**
   * POST /api/bot/pedidos
   * Recebe pedido gerado pelo n8n / bot WhatsApp
   */
  async criarPedido(req: Request, res: Response) {
    try {
      const {
        cliente,
        tipoEntrega = 'ENTREGA',
        dataHoraEntrega,
        itens,
        taxaEntrega = 0,
        formaPagamento = 'PIX',
        observacoesGerais = '',
        origem = 'WHATSAPP_BOT',
      } = req.body;

      if (!cliente || !cliente.nome || !cliente.telefone) {
        return res.status(400).json({
          error: 'Dados do cliente inválidos. Nome e telefone são obrigatórios.',
        });
      }

      if (!itens || !Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({
          error: 'O pedido deve conter pelo menos 1 item.',
        });
      }

      const cleanPhone = normalizePhone(cliente.telefone);

      // 1. Cadastra ou atualiza o cliente
      let clientRecord = await prisma.client.findFirst({
        where: {
          OR: [
            { telefone: cleanPhone },
            { telefone: cleanPhone.startsWith('55') ? cleanPhone.slice(2) : cleanPhone },
          ],
        },
      });

      if (clientRecord) {
        clientRecord = await prisma.client.update({
          where: { id: clientRecord.id },
          data: {
            nome: cliente.nome || clientRecord.nome,
            endereco: cliente.endereco || clientRecord.endereco,
          },
        });
      } else {
        clientRecord = await prisma.client.create({
          data: {
            nome: cliente.nome,
            telefone: cleanPhone,
            endereco: cliente.endereco || null,
          },
        });
      }

      // 2. Busca catálogo de produtos para validação e preços atuais
      const todosProdutos = await prisma.product.findMany();

      // 3. Monta itens do pedido calculando valores corretos
      let subtotalCalculado = 0;
      const orderItemsData: any[] = [];

      for (const item of itens) {
        const qtd = Number(item.quantidade) || 1;
        const queryTerm = (item.produtoId || item.nome || '').toLowerCase().trim();

        // Tenta encontrar por ID ou por Nome
        let matchedProduct = todosProdutos.find(
          (p) => p.id.toLowerCase() === queryTerm || p.nome.toLowerCase() === queryTerm
        );

        // Se não achou exato, tenta substring do nome
        if (!matchedProduct && queryTerm) {
          matchedProduct = todosProdutos.find((p) =>
            p.nome.toLowerCase().includes(queryTerm) || queryTerm.includes(p.nome.toLowerCase())
          );
        }

        const nomeProduto = matchedProduct ? matchedProduct.nome : (item.nome || item.produtoId || 'Produto Artesanal');
        const precoUnitario = matchedProduct ? matchedProduct.preco : (Number(item.precoUnitario) || 0);
        const unidade = matchedProduct ? matchedProduct.unidade : (item.unidade || 'Unidade');
        const itemSubtotal = precoUnitario * qtd;

        subtotalCalculado += itemSubtotal;

        orderItemsData.push({
          produtoId: matchedProduct ? matchedProduct.id : null,
          nomeProduto,
          unidade,
          precoUnitario,
          quantidade: qtd,
          subtotal: itemSubtotal,
          observacao: item.observacao || null,
        });
      }

      const taxa = Number(taxaEntrega) || (tipoEntrega === 'ENTREGA' ? 10.0 : 0);
      const totalCalculado = subtotalCalculado + taxa;
      const sinalCalculado = Math.round((totalCalculado * 0.5) * 100) / 100;

      // 4. Gera número sequencial (#001, #002...)
      const totalPedidosExistentes = await prisma.order.count();
      const proximoNumero = `#${String(totalPedidosExistentes + 1).padStart(3, '0')}`;

      // Data de entrega
      let dataEntrega = new Date();
      if (dataHoraEntrega) {
        const parsed = new Date(dataHoraEntrega);
        if (!isNaN(parsed.getTime())) {
          dataEntrega = parsed;
        }
      } else {
        // Padrão: amanhã no mesmo horário
        dataEntrega.setDate(dataEntrega.getDate() + 1);
      }

      // 5. Cria pedido no banco
      const novoPedido = await prisma.order.create({
        data: {
          numero: proximoNumero,
          clienteId: clientRecord.id,
          status: 'NOVO_ORCAMENTO',
          origem: origem || 'WHATSAPP_BOT',
          tipoEntrega: tipoEntrega || 'ENTREGA',
          dataHoraEntrega: dataEntrega,
          taxaEntrega: taxa,
          subtotal: subtotalCalculado,
          total: totalCalculado,
          formaPagamento: formaPagamento || 'PIX',
          statusPagamento: 'PENDENTE',
          valorSinal: sinalCalculado,
          observacoesGerais: observacoesGerais || null,
          itens: {
            create: orderItemsData,
          },
        },
        include: {
          cliente: true,
          itens: {
            include: {
              produto: true,
            },
          },
        },
      });

      // 6. Dispara evento SSE em tempo real para o Frontend!
      sseService.broadcast('NEW_ORDER', novoPedido);

      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });

      return res.status(201).json({
        success: true,
        mensagem: 'Pedido recebido com sucesso!',
        pedido: novoPedido,
        resumo: {
          numero: novoPedido.numero,
          cliente: clientRecord.nome,
          subtotal: subtotalCalculado,
          taxaEntrega: taxa,
          total: totalCalculado,
          valorSinal: sinalCalculado,
          chavePix: settings?.chavePix || 'contato@saborreal.com.br',
        },
      });
    } catch (error) {
      console.error('Erro ao criar pedido via bot:', error);
      return res.status(500).json({ error: 'Erro ao processar pedido do bot' });
    }
  },
};
