import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db.js';

export async function requireBotApiKey(req: Request, res: Response, next: NextFunction) {
  const apiKey = req.headers['x-api-key'] || req.query.apiKey;

  if (!apiKey) {
    return res.status(401).json({
      error: 'Não autorizado',
      message: 'Header "x-api-key" ausente. Forneça a chave de API do Bot.',
    });
  }

  // Verifica na tabela de configurações ou variável de ambiente
  const envKey = process.env.BOT_API_KEY || 'doceria_secret_bot_key_2026';
  const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
  const validKey = settings?.botApiKey || envKey;

  if (apiKey !== validKey && apiKey !== envKey) {
    return res.status(403).json({
      error: 'Proibido',
      message: 'Chave "x-api-key" inválida.',
    });
  }

  next();
}
