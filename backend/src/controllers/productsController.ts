import { Request, Response } from 'express';
import { prisma } from '../db.js';

export const productsController = {
  async listar(req: Request, res: Response) {
    try {
      const { categoria, ativo, search } = req.query;

      const where: any = {};
      if (categoria && typeof categoria === 'string') {
        where.categoria = categoria;
      }
      if (ativo !== undefined) {
        where.ativo = ativo === 'true';
      }
      if (search && typeof search === 'string') {
        where.OR = [
          { nome: { contains: search } },
          { descricao: { contains: search } },
        ];
      }

      const produtos = await prisma.product.findMany({
        where,
        orderBy: [{ categoria: 'asc' }, { nome: 'asc' }],
      });

      return res.json(produtos);
    } catch (error) {
      console.error('Erro ao listar produtos:', error);
      return res.status(500).json({ error: 'Erro ao listar produtos' });
    }
  },

  async obterPorId(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const produto = await prisma.product.findUnique({ where: { id } });
      if (!produto) return res.status(404).json({ error: 'Produto não encontrado' });
      return res.json(produto);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao obter produto' });
    }
  },

  async criar(req: Request, res: Response) {
    try {
      const { nome, categoria, unidade, preco, descricao, ativo = true, imagemUrl } = req.body;

      if (!nome || !categoria || !unidade || preco === undefined) {
        return res.status(400).json({ error: 'Nome, categoria, unidade e preço são obrigatórios' });
      }

      const novoProduto = await prisma.product.create({
        data: {
          nome,
          categoria,
          unidade,
          preco: Number(preco),
          descricao,
          ativo: Boolean(ativo),
          imagemUrl,
        },
      });

      return res.status(201).json(novoProduto);
    } catch (error) {
      console.error('Erro ao criar produto:', error);
      return res.status(500).json({ error: 'Erro ao criar produto' });
    }
  },

  async atualizar(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { nome, categoria, unidade, preco, descricao, ativo, imagemUrl } = req.body;

      const atualizado = await prisma.product.update({
        where: { id },
        data: {
          nome,
          categoria,
          unidade,
          preco: preco !== undefined ? Number(preco) : undefined,
          descricao,
          ativo: ativo !== undefined ? Boolean(ativo) : undefined,
          imagemUrl,
        },
      });

      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao atualizar produto:', error);
      return res.status(500).json({ error: 'Erro ao atualizar produto' });
    }
  },

  async toggleAtivo(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const prod = await prisma.product.findUnique({ where: { id } });
      if (!prod) return res.status(404).json({ error: 'Produto não encontrado' });

      const atualizado = await prisma.product.update({
        where: { id },
        data: { ativo: !prod.ativo },
      });

      return res.json(atualizado);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao alternar status do produto' });
    }
  },

  async excluir(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await prisma.product.delete({ where: { id } });
      return res.json({ success: true, message: 'Produto removido com sucesso' });
    } catch (error) {
      console.error('Erro ao excluir produto:', error);
      return res.status(500).json({ error: 'Erro ao excluir produto. Verifique se ele já foi utilizado em pedidos.' });
    }
  },
};
