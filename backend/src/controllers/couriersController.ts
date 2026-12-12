import { Request, Response } from 'express';
import { prisma } from '../db.js';

export const couriersController = {
  async listar(_req: Request, res: Response) {
    try {
      const couriers = await prisma.courier.findMany({
        orderBy: [{ ativo: 'desc' }, { nome: 'asc' }],
      });
      return res.json(couriers);
    } catch (error) {
      console.error('Erro ao listar entregadores:', error);
      return res.status(500).json({ error: 'Erro ao listar entregadores' });
    }
  },

  async criar(req: Request, res: Response) {
    try {
      const nome = String(req.body?.nome || '').trim();
      const telefone = String(req.body?.telefone || '').replace(/\D/g, '');
      if (!nome || telefone.length < 10) {
        return res.status(400).json({ error: 'Informe o nome e WhatsApp válido (DDD + número) do entregador.' });
      }
      const created = await prisma.courier.create({
        data: { nome, telefone, ativo: true },
      });
      return res.status(201).json(created);
    } catch (error) {
      console.error('Erro ao criar entregador:', error);
      return res.status(500).json({ error: 'Erro ao cadastrar entregador' });
    }
  },

  async atualizar(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data: any = {};
      if (req.body?.nome !== undefined) data.nome = String(req.body.nome).trim();
      if (req.body?.telefone !== undefined) data.telefone = String(req.body.telefone).replace(/\D/g, '');
      if (req.body?.ativo !== undefined) data.ativo = Boolean(req.body.ativo);

      const updated = await prisma.courier.update({ where: { id }, data });
      return res.json(updated);
    } catch (error) {
      console.error('Erro ao atualizar entregador:', error);
      return res.status(500).json({ error: 'Erro ao atualizar entregador' });
    }
  },

  async excluir(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await prisma.courier.delete({ where: { id } });
      return res.json({ success: true });
    } catch (error) {
      console.error('Erro ao excluir entregador:', error);
      return res.status(500).json({ error: 'Erro ao excluir entregador' });
    }
  },
};
