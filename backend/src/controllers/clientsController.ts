import { Request, Response } from 'express';
import { prisma } from '../db.js';

export const clientsController = {
  async listar(req: Request, res: Response) {
    try {
      const { search } = req.query;

      const where: any = {};
      if (search && typeof search === 'string') {
        where.OR = [
          { nome: { contains: search } },
          { telefone: { contains: search } },
          { endereco: { contains: search } },
        ];
      }

      const clientes = await prisma.client.findMany({
        where,
        orderBy: { nome: 'asc' },
        include: {
          _count: {
            select: { orders: true },
          },
          orders: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              dataHoraEntrega: true,
              total: true,
            },
          },
        },
      });

      return res.json(clientes);
    } catch (error) {
      console.error('Erro ao listar clientes:', error);
      return res.status(500).json({ error: 'Erro ao listar clientes' });
    }
  },

  async obterPorId(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const cliente = await prisma.client.findUnique({
        where: { id },
        include: {
          orders: {
            orderBy: { createdAt: 'desc' },
            include: {
              itens: true,
            },
          },
        },
      });

      if (!cliente) return res.status(404).json({ error: 'Cliente não encontrado' });
      return res.json(cliente);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao obter cliente' });
    }
  },

  async criar(req: Request, res: Response) {
    try {
      const { nome, telefone, endereco, bairro, cidade } = req.body;
      if (!nome || !telefone) {
        return res.status(400).json({ error: 'Nome e telefone são obrigatórios' });
      }

      const cleanPhone = telefone.replace(/\D/g, '');

      const novoCliente = await prisma.client.create({
        data: {
          nome,
          telefone: cleanPhone,
          endereco,
          bairro,
          cidade,
        },
      });

      return res.status(201).json(novoCliente);
    } catch (error) {
      console.error('Erro ao criar cliente:', error);
      return res.status(500).json({ error: 'Erro ao criar cliente. Telefone pode já estar cadastrado.' });
    }
  },

  async atualizar(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { nome, telefone, endereco, bairro, cidade } = req.body;

      const data: any = {};
      if (nome) data.nome = nome;
      if (telefone) data.telefone = telefone.replace(/\D/g, '');
      if (endereco !== undefined) data.endereco = endereco;
      if (bairro !== undefined) data.bairro = bairro;
      if (cidade !== undefined) data.cidade = cidade;

      const clienteAtualizado = await prisma.client.update({
        where: { id },
        data,
      });

      return res.json(clienteAtualizado);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao atualizar cliente' });
    }
  },

  async excluir(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await prisma.client.delete({ where: { id } });
      return res.json({ success: true, message: 'Cliente removido com sucesso' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao remover cliente' });
    }
  },
};
