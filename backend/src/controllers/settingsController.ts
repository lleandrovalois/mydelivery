import { Request, Response } from 'express';
import { prisma } from '../db.js';

export const settingsController = {
  async obter(req: Request, res: Response) {
    try {
      let settings = await prisma.storeSettings.findUnique({
        where: { id: 'default' },
      });

      if (!settings) {
        settings = await prisma.storeSettings.create({
          data: {
            id: 'default',
            nomeLoja: 'Doceria & Salgateria Sabor Real',
            telefoneLoja: '5511987654321',
            chavePix: 'contato@saborreal.com.br',
            taxaEntregaPadrao: 10.0,
            botApiKey: process.env.BOT_API_KEY || 'doceria_secret_bot_key_2026',
            notificarWhatsAppStatus: true,
          },
        });
      }

      return res.json(settings);
    } catch (error) {
      console.error('Erro ao obter configurações:', error);
      return res.status(500).json({ error: 'Erro ao obter configurações' });
    }
  },

  async atualizar(req: Request, res: Response) {
    try {
      const {
        nomeLoja,
        telefoneLoja,
        chavePix,
        taxaEntregaPadrao,
        evolutionApiUrl,
        evolutionApiKey,
        evolutionInstance,
        notificarWhatsAppStatus,
        botApiKey,
      } = req.body;

      const atualizado = await prisma.storeSettings.upsert({
        where: { id: 'default' },
        update: {
          nomeLoja,
          telefoneLoja,
          chavePix,
          taxaEntregaPadrao: taxaEntregaPadrao !== undefined ? Number(taxaEntregaPadrao) : undefined,
          evolutionApiUrl,
          evolutionApiKey,
          evolutionInstance,
          notificarWhatsAppStatus: notificarWhatsAppStatus !== undefined ? Boolean(notificarWhatsAppStatus) : undefined,
          botApiKey,
        },
        create: {
          id: 'default',
          nomeLoja: nomeLoja || 'Doceria & Salgateria Sabor Real',
          telefoneLoja: telefoneLoja || '5511987654321',
          chavePix: chavePix || 'contato@saborreal.com.br',
          taxaEntregaPadrao: Number(taxaEntregaPadrao) || 10.0,
          evolutionApiUrl,
          evolutionApiKey,
          evolutionInstance,
          notificarWhatsAppStatus: notificarWhatsAppStatus !== undefined ? Boolean(notificarWhatsAppStatus) : true,
          botApiKey: botApiKey || 'doceria_secret_bot_key_2026',
        },
      });

      return res.json(atualizado);
    } catch (error) {
      console.error('Erro ao salvar configurações:', error);
      return res.status(500).json({ error: 'Erro ao salvar configurações' });
    }
  },
};
