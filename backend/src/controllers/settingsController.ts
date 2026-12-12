import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { evolutionService } from '../services/evolutionService.js';
import { sseService } from '../services/sseService.js';
import { escapeHtml, parseTaxasPorBairro } from '../utils/orderHelpers.js';

function maskSecret(val?: string | null): string {
  if (!val) return '';
  if (val.length <= 6) return '••••••';
  return `••••••••${val.slice(-4)}`;
}

export function isGlobalBotPaused(settings?: { botPausadoGlobal?: boolean; botPausadoAte?: Date | string | null } | null): boolean {
  if (!settings) return false;
  if (settings.botPausadoGlobal) return true;
  if (settings.botPausadoAte) {
    const until = new Date(settings.botPausadoAte);
    if (!isNaN(until.getTime()) && until > new Date()) return true;
  }
  return false;
}

function serializeSettings(settings: any) {
  return {
    ...settings,
    botPausadoAtivo: isGlobalBotPaused(settings),
    taxasPorBairroParsed: parseTaxasPorBairro(settings.taxasPorBairro),
    evolutionApiKey: '',
    evolutionApiKeyMasked: maskSecret(settings.evolutionApiKey),
    hasEvolutionApiKey: Boolean(settings.evolutionApiKey),
    botApiKey: '',
    botApiKeyMasked: maskSecret(settings.botApiKey),
    hasBotApiKey: Boolean(settings.botApiKey),
  };
}

async function getOrCreateSettings() {
  let settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
  if (!settings) {
    settings = await prisma.storeSettings.create({
      data: {
        id: 'default',
        nomeLoja: 'Minha Loja Delivery',
        subtituloLoja: 'Gestão de Pedidos & Atendimento WhatsApp',
        nomeAtendenteBot: 'Ana',
        telefoneLoja: '',
        chavePix: '',
        taxaEntregaPadrao: 12.0,
        percentualSinal: 50.0,
        horarioFuncionamento: 'Segunda a Sábado, das 08h às 19h',
        antecedenciaMinimaHoras: 24,
        permitirSimulador: false,
        botApiKey: process.env.BOT_API_KEY || '',
        evolutionApiUrl: process.env.EVOLUTION_API_URL || 'http://delivery-evolution-api:8080',
        evolutionApiKey: process.env.EVOLUTION_API_KEY || '',
        evolutionInstance: 'doceria-bot',
        notificarWhatsAppStatus: true,
      },
    });
  }
  return settings;
}

export const settingsController = {
  async obterPublico(_req: Request, res: Response) {
    try {
      const settings = await getOrCreateSettings();
      return res.json({
        nomeLoja: settings.nomeLoja,
        subtituloLoja: settings.subtituloLoja,
        nomeAtendenteBot: settings.nomeAtendenteBot,
        percentualSinal: settings.percentualSinal,
      });
    } catch (error) {
      console.error('Erro ao obter branding público:', error);
      return res.json({
        nomeLoja: 'Gestão de Delivery',
        subtituloLoja: 'Gestão de Pedidos & Atendimento WhatsApp',
        nomeAtendenteBot: 'Ana',
        percentualSinal: 50,
      });
    }
  },

  async obter(_req: Request, res: Response) {
    try {
      const settings = await getOrCreateSettings();
      return res.json(serializeSettings(settings));
    } catch (error) {
      console.error('Erro ao obter configurações:', error);
      return res.status(500).json({ error: 'Erro ao obter configurações' });
    }
  },

  async atualizar(req: Request, res: Response) {
    try {
      const {
        nomeLoja,
        subtituloLoja,
        nomeAtendenteBot,
        telefoneLoja,
        chavePix,
        bancoPix,
        taxaEntregaPadrao,
        percentualSinal,
        taxasPorBairro,
        horarioFuncionamento,
        antecedenciaMinimaHoras,
        mensagemBoasVindasBot,
        permitirSimulador,
        evolutionApiUrl,
        evolutionApiKey,
        evolutionInstance,
        notificarWhatsAppStatus,
        botApiKey,
      } = req.body;

      const shouldUpdateEvoKey =
        typeof evolutionApiKey === 'string' &&
        evolutionApiKey.trim().length > 0 &&
        !evolutionApiKey.includes('••••');

      const shouldUpdateBotKey =
        typeof botApiKey === 'string' &&
        botApiKey.trim().length > 0 &&
        !botApiKey.includes('••••');

      let taxasSerializadas: string | null | undefined = undefined;
      if (taxasPorBairro !== undefined) {
        if (Array.isArray(taxasPorBairro)) {
          const clean = taxasPorBairro
            .map((t: any) => ({ bairro: String(t?.bairro || '').trim(), taxa: Number(t?.taxa) }))
            .filter((t) => t.bairro.length > 0 && Number.isFinite(t.taxa) && t.taxa >= 0);
          taxasSerializadas = clean.length > 0 ? JSON.stringify(clean) : null;
        } else if (typeof taxasPorBairro === 'string') {
          const parsed = parseTaxasPorBairro(taxasPorBairro);
          taxasSerializadas = parsed.length > 0 ? JSON.stringify(parsed) : null;
        } else if (taxasPorBairro === null) {
          taxasSerializadas = null;
        }
      }

      const existing = await getOrCreateSettings();

      const parsedPct =
        percentualSinal !== undefined && Number.isFinite(Number(percentualSinal))
          ? Math.min(100, Math.max(0, Number(percentualSinal)))
          : undefined;

      const parsedAntecedencia =
        antecedenciaMinimaHoras !== undefined && Number.isFinite(Number(antecedenciaMinimaHoras))
          ? Math.max(0, Math.round(Number(antecedenciaMinimaHoras)))
          : undefined;

      const updateData: any = {
        nomeLoja: nomeLoja !== undefined ? String(nomeLoja).trim() || existing.nomeLoja : undefined,
        subtituloLoja: subtituloLoja !== undefined ? String(subtituloLoja).trim() : undefined,
        nomeAtendenteBot: nomeAtendenteBot !== undefined ? String(nomeAtendenteBot).trim() || 'Ana' : undefined,
        telefoneLoja: telefoneLoja !== undefined ? String(telefoneLoja).trim() : undefined,
        chavePix: chavePix !== undefined ? String(chavePix).trim() : undefined,
        bancoPix: bancoPix !== undefined ? (String(bancoPix).trim() || null) : undefined,
        taxaEntregaPadrao:
          taxaEntregaPadrao !== undefined && Number.isFinite(Number(taxaEntregaPadrao))
            ? Math.max(0, Number(taxaEntregaPadrao))
            : undefined,
        percentualSinal: parsedPct,
        taxasPorBairro: taxasSerializadas,
        horarioFuncionamento: horarioFuncionamento !== undefined ? String(horarioFuncionamento).trim() : undefined,
        antecedenciaMinimaHoras: parsedAntecedencia,
        mensagemBoasVindasBot: mensagemBoasVindasBot !== undefined ? String(mensagemBoasVindasBot).trim() : undefined,
        permitirSimulador: permitirSimulador !== undefined ? Boolean(permitirSimulador) : undefined,
        evolutionApiUrl: evolutionApiUrl !== undefined ? String(evolutionApiUrl).trim() : undefined,
        evolutionInstance: evolutionInstance !== undefined ? String(evolutionInstance).trim() : undefined,
        notificarWhatsAppStatus:
          notificarWhatsAppStatus !== undefined ? Boolean(notificarWhatsAppStatus) : undefined,
      };
      if (shouldUpdateEvoKey) updateData.evolutionApiKey = evolutionApiKey.trim();
      if (shouldUpdateBotKey) updateData.botApiKey = botApiKey.trim();

      const atualizado = await prisma.storeSettings.update({
        where: { id: 'default' },
        data: updateData,
      });

      return res.json(serializeSettings(atualizado));
    } catch (error) {
      console.error('Erro ao salvar configurações:', error);
      return res.status(500).json({ error: 'Erro ao salvar configurações' });
    }
  },

  async atualizarPausaGlobalBot(req: Request, res: Response) {
    try {
      await getOrCreateSettings();
      const pausado = Boolean(req.body?.pausado);
      const minutosRaw = req.body?.minutos;
      const minutos =
        minutosRaw !== undefined && minutosRaw !== null && Number.isFinite(Number(minutosRaw))
          ? Math.min(10080, Math.max(0, Math.round(Number(minutosRaw))))
          : 0;

      let botPausadoGlobal = false;
      let botPausadoAte: Date | null = null;

      if (pausado) {
        if (minutos > 0) {
          botPausadoGlobal = false;
          botPausadoAte = new Date(Date.now() + minutos * 60 * 1000);
        } else {
          botPausadoGlobal = true;
          botPausadoAte = null;
        }
      }

      const atualizado = await prisma.storeSettings.update({
        where: { id: 'default' },
        data: {
          botPausadoGlobal,
          botPausadoAte,
        },
      });

      const serialized = serializeSettings(atualizado);
      sseService.broadcast('BOT_GLOBAL_PAUSE_UPDATED', {
        botPausadoGlobal: serialized.botPausadoGlobal,
        botPausadoAte: serialized.botPausadoAte,
        botPausadoAtivo: serialized.botPausadoAtivo,
      });

      console.log(
        `[BOT] Pausa global ${serialized.botPausadoAtivo ? 'ATIVADA' : 'DESATIVADA'}${
          serialized.botPausadoAte ? ` até ${new Date(serialized.botPausadoAte).toISOString()}` : ''
        }`
      );

      return res.json(serialized);
    } catch (error) {
      console.error('Erro ao atualizar pausa global do bot:', error);
      return res.status(500).json({ error: 'Erro ao alterar pausa global do bot' });
    }
  },

  async obterWhatsappStatus(_req: Request, res: Response) {
    try {
      const status = await evolutionService.getConnectionStatus();
      return res.json(status);
    } catch (error) {
      console.error('Erro ao verificar status WhatsApp:', error);
      return res.status(500).json({ connected: false, state: 'error' });
    }
  },

  async obterQrCode(req: Request, res: Response) {
    try {
      const settings = await getOrCreateSettings();

      const evoUrl = process.env.EVOLUTION_API_URL || settings?.evolutionApiUrl || 'http://delivery-evolution-api:8080';
      const evoKey = process.env.EVOLUTION_API_KEY || settings?.evolutionApiKey || '';
      const instance = settings?.evolutionInstance || 'doceria-bot';
      const safeStoreName = escapeHtml(settings.nomeLoja || 'Painel Delivery');

      if (!evoKey) {
        return res.status(400).json({ error: 'Evolution API Key não configurada.' });
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(`${evoUrl.replace(/\/$/, '')}/instance/connect/${encodeURIComponent(instance)}`, {
        headers: { apikey: evoKey },
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data: any = await response.json();

      if (req.headers.accept && req.headers.accept.includes('text/html')) {
        const qrImage = data.base64 || (data.qrcode ? data.qrcode.base64 : '');
        const isConnected =
          data.instance?.state === 'open' ||
          data.instance?.status === 'open' ||
          data.connectionStatus === 'open' ||
          data.status === 'open';

        const phone = escapeHtml(
          data.instance?.ownerJid ? data.instance.ownerJid.replace('@s.whatsapp.net', '') : ''
        );

        return res.send(`
          <!DOCTYPE html>
          <html lang="pt-BR">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Conectar WhatsApp - ${safeStoreName}</title>
            <meta http-equiv="refresh" content="${isConnected ? 30 : 10}">
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #FAF8F5; color: #4A2C2A; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
              .card { background: white; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); padding: 32px; max-width: 440px; width: 100%; border: 1px solid #E5E7EB; text-align: center; }
              h1 { font-size: 20px; margin-bottom: 8px; color: #4A2C2A; }
              p { font-size: 14px; color: #6B7280; margin-bottom: 20px; line-height: 1.5; }
              img { border-radius: 12px; border: 4px solid #F3F4F6; margin-bottom: 16px; width: 280px; height: 280px; }
              .badge { display: inline-block; padding: 8px 16px; border-radius: 9999px; font-size: 14px; font-weight: 600; margin-bottom: 16px; }
              .badge-waiting { background: #FEF3C7; color: #92400E; }
              .badge-connected { background: #D1FAE5; color: #065F46; }
              .instructions { text-align: left; background: #F9FAFB; padding: 16px; border-radius: 10px; font-size: 13px; color: #4B5563; }
              .instructions ol { margin: 0; padding-left: 20px; }
              .instructions li { margin-bottom: 6px; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>WhatsApp — ${safeStoreName}</h1>
              ${isConnected ? `
                <div class="badge badge-connected">WhatsApp Conectado com Sucesso!</div>
                <p style="color: #059669; font-weight: 600; font-size: 16px;">O atendimento automático está ativo e pronto!</p>
                ${phone ? `<p style="color: #4B5563; font-size: 13px;">Número conectado: <strong>+${phone}</strong></p>` : ''}
              ` : qrImage ? `
                <p>Escaneie o QR Code abaixo com o WhatsApp oficial da loja.</p>
                <div class="badge badge-waiting">Aguardando leitura do QR Code...</div>
                <div><img src="${qrImage}" alt="QR Code WhatsApp" /></div>
                <div class="instructions">
                  <strong>Instruções de conexão:</strong>
                  <ol>
                    <li>Abra o WhatsApp no aparelho da loja</li>
                    <li>Toque no menu (⋮ ou Configurações)</li>
                    <li>Selecione <strong>Aparelhos conectados</strong></li>
                    <li>Toque em <strong>Conectar um aparelho</strong> e aponte a câmera</li>
                  </ol>
                </div>
              ` : `
                <div class="badge badge-waiting">Inicializando conexão WhatsApp...</div>
                <p>Atualize a página em instantes caso o código demore a carregar.</p>
              `}
            </div>
          </body>
          </html>
        `);
      }

      return res.json(data);
    } catch (error) {
      console.error('Erro ao obter QR Code:', error);
      return res.status(500).json({ error: 'Erro ao gerar QR Code' });
    }
  },
};
