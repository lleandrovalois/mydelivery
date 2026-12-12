import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { isValidDeliveryAddress, recordClientAddress } from '../utils/orderHelpers.js';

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
          { enderecos: { some: { endereco: { contains: search } } } },
        ];
      }

      const clientes = await prisma.client.findMany({
        where,
        orderBy: { nome: 'asc' },
        include: {
          _count: { select: { orders: true } },
          enderecos: {
            orderBy: { lastUsedAt: 'desc' },
            take: 5,
          },
          orders: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { dataHoraEntrega: true, total: true },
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
          enderecos: {
            orderBy: { lastUsedAt: 'desc' },
            take: 5,
          },
          orders: {
            orderBy: { createdAt: 'desc' },
            include: { itens: true },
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
      const cleanPhone = String(telefone).replace(/\D/g, '');
      const novoCliente = await prisma.client.create({
        data: { nome: String(nome).trim(), telefone: cleanPhone, endereco, bairro, cidade },
      });
      if (isValidDeliveryAddress(endereco)) {
        await recordClientAddress(novoCliente.id, endereco);
      }
      const withAddrs = await prisma.client.findUnique({
        where: { id: novoCliente.id },
        include: { enderecos: { orderBy: { lastUsedAt: 'desc' }, take: 5 } },
      });
      return res.status(201).json(withAddrs || novoCliente);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        return res.status(409).json({ error: 'Já existe um cliente cadastrado com este telefone.' });
      }
      console.error('Erro ao criar cliente:', error);
      return res.status(500).json({ error: 'Erro ao criar cliente.' });
    }
  },

  async atualizar(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { nome, telefone, endereco, bairro, cidade } = req.body;
      const data: any = {};
      if (nome) data.nome = String(nome).trim();
      if (telefone) data.telefone = String(telefone).replace(/\D/g, '');
      if (endereco !== undefined) data.endereco = endereco;
      if (bairro !== undefined) data.bairro = bairro;
      if (cidade !== undefined) data.cidade = cidade;

      await prisma.client.update({ where: { id }, data });
      if (isValidDeliveryAddress(endereco)) {
        await recordClientAddress(id, endereco);
      }
      const clienteAtualizado = await prisma.client.findUnique({
        where: { id },
        include: { enderecos: { orderBy: { lastUsedAt: 'desc' }, take: 5 } },
      });
      return res.json(clienteAtualizado);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao atualizar cliente' });
    }
  },

  async pausarBot(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const minutos = Number(req.body?.minutos ?? 0);
      const pauseUntil = minutos > 0 ? new Date(Date.now() + Math.min(1440, minutos) * 60 * 1000) : null;
      const updated = await prisma.client.update({
        where: { id },
        data: { botPausedUntil: pauseUntil },
      });
      return res.json(updated);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao alterar pausa do bot para o cliente' });
    }
  },

  async excluir(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const count = await prisma.order.count({ where: { clienteId: id } });
      if (count > 0) {
        return res.status(409).json({
          error: `Não é possível excluir: cliente possui ${count} pedido(s) vinculado(s).`,
        });
      }
      await prisma.client.delete({ where: { id } });
      return res.json({ success: true, message: 'Cliente removido com sucesso' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao remover cliente' });
    }
  },
};
