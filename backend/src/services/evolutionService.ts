import { prisma } from '../db.js';
import { formatBRL } from '../utils/orderHelpers.js';
import { buildTrackingUrl } from '../controllers/trackingController.js';

const recentNotifications = new Map<string, number>();
const DEDUP_WINDOW_MS = 60 * 1000;

function formatWhatsAppPhone(raw: string): string {
  let phone = String(raw || '').replace(/\D/g, '');
  if (!phone.startsWith('55') && phone.length <= 11) {
    phone = `55${phone}`;
  }
  return phone;
}

function pruneDedupMap(now: number) {
  if (recentNotifications.size > 500) {
    for (const [k, ts] of recentNotifications.entries()) {
      if (now - ts > DEDUP_WINDOW_MS) recentNotifications.delete(k);
    }
  }
}

async function sendTextMessage(
  evoUrl: string,
  evoKey: string,
  instance: string,
  phone: string,
  text: string
): Promise<{ ok: boolean; status?: number; errBody?: string }> {
  const cleanUrl = evoUrl.replace(/\/$/, '');
  const url = `${cleanUrl}/message/sendText/${encodeURIComponent(instance)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: evoKey,
      },
      body: JSON.stringify({
        number: phone,
        options: {
          delay: 1200,
          presence: 'composing',
          linkPreview: false,
        },
        text,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return { ok: false, status: response.status, errBody };
    }
    return { ok: true };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export const evolutionService = {
  async getConnectionStatus(): Promise<{
    connected: boolean;
    state: string;
    instance: string;
    configured: boolean;
    error?: string;
  }> {
    const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
    const evoUrl = (process.env.EVOLUTION_API_URL || settings?.evolutionApiUrl || 'http://delivery-evolution-api:8080').trim();
    const evoKey = (process.env.EVOLUTION_API_KEY || settings?.evolutionApiKey || '').trim();
    const instance = (settings?.evolutionInstance || 'doceria-bot').trim();

    if (!evoUrl || !evoKey || !instance) {
      return { connected: false, state: 'unconfigured', instance, configured: false };
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${evoUrl.replace(/\/$/, '')}/instance/connectionState/${encodeURIComponent(instance)}`, {
        headers: { apikey: evoKey },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        return {
          connected: false,
          state: 'error',
          instance,
          configured: true,
          error: `Evolution API respondeu HTTP ${res.status}`,
        };
      }

      const data: any = await res.json();
      const state = String(data?.instance?.state || data?.state || 'close').toLowerCase();
      return {
        connected: state === 'open',
        state,
        instance,
        configured: true,
      };
    } catch (err: any) {
      return {
        connected: false,
        state: 'unreachable',
        instance,
        configured: true,
        error: err?.message || 'Falha ao consultar Evolution API',
      };
    }
  },

  async notifyOrderStatus(orderId: string, novoStatus: string): Promise<{ sent: boolean; reason?: string }> {
    try {
      const dedupKey = `status:${orderId}:${novoStatus}`;
      const now = Date.now();
      const lastSentAt = recentNotifications.get(dedupKey);
      if (lastSentAt && now - lastSentAt < DEDUP_WINDOW_MS) {
        console.log(`[Evolution API] Notificação duplicada ignorada (${dedupKey}).`);
        return { sent: false, reason: 'duplicate_suppressed' };
      }

      const settings = await prisma.storeSettings.findUnique({
        where: { id: 'default' },
      });

      if (!settings || !settings.notificarWhatsAppStatus) {
        return { sent: false, reason: 'notifications_disabled' };
      }

      const evoUrl = (process.env.EVOLUTION_API_URL || settings.evolutionApiUrl || '').trim();
      const evoKey = (process.env.EVOLUTION_API_KEY || settings.evolutionApiKey || '').trim();
      const instance = (settings.evolutionInstance || '').trim();

      if (!evoUrl || !evoKey || !instance) {
        return { sent: false, reason: 'evolution_not_configured' };
      }

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { cliente: true, itens: true },
      });

      if (!order || !order.cliente.telefone) {
        return { sent: false, reason: 'missing_phone' };
      }

      const nomeLoja = settings.nomeLoja || 'nossa loja';
      const valorDevFmt = formatBRL(order.valorDevolucao || 0);
      const statusMap: Record<string, string> = {
        CONFIRMADO: '🎉 *Pedido Confirmado!* Seu pedido já foi agendado com sucesso na nossa fila de produção.',
        EM_PRODUCAO: '👩‍🍳 *Em Produção!* Nossa equipe já começou a preparar o seu pedido com todo carinho.',
        PRONTO_ENTREGA:
          order.tipoEntrega === 'ENTREGA'
            ? '🛵 *Saiu para Entrega!* Seu pedido está a caminho do endereço informado!'
            : '🎁 *Pronto para Retirada!* Seu pedido já está embalado e pronto te esperando no balcão!',
        CONCLUIDO: `✨ *Pedido Concluído!* Muito obrigado por escolher a *${nomeLoja}*. Bom apetite!`,
        AGUARDANDO_ESTORNO:
          `🔄 *Pedido Cancelado — Devolução em Andamento.* Seu pedido foi cancelado e entrou na nossa fila de devolução do valor pago (*${valorDevFmt}*).` +
          (order.chavePixEstorno
            ? ` Chave Pix registrada: *${order.chavePixEstorno}*.`
            : ' Por favor, nos envie sua *chave Pix* por aqui para agilizar o estorno!'),
        CANCELADO: '❌ *Pedido Cancelado.* Seu pedido foi cancelado no nosso sistema. Se precisar refazer ou tirar alguma dúvida, estamos por aqui!',
      };

      const mensagemStatus = statusMap[novoStatus];
      if (!mensagemStatus) return { sent: false, reason: 'status_not_notifiable' };

      const trackingUrl =
        novoStatus !== 'CONCLUIDO' && novoStatus !== 'CANCELADO' && novoStatus !== 'AGUARDANDO_ESTORNO'
          ? buildTrackingUrl(order.trackingToken)
          : null;

      const mensagem =
        `Olá, *${order.cliente.nome}*!\n\n` +
        `Atualização sobre o seu pedido *${order.numero}* (*${nomeLoja}*):\n` +
        `${mensagemStatus}\n` +
        (trackingUrl ? `\n📍 *Acompanhe seu pedido ao vivo:*\n${trackingUrl}\n` : '') +
        `\nQualquer dúvida estamos à disposição!`;

      const phone = formatWhatsAppPhone(order.cliente.telefone);
      recentNotifications.set(dedupKey, now);
      pruneDedupMap(now);

      const result = await sendTextMessage(evoUrl, evoKey, instance, phone, mensagem);
      if (!result.ok) {
        recentNotifications.delete(dedupKey);
        console.error(
          `[Evolution API] Falha HTTP ${result.status} ao enviar para ${phone} (pedido ${order.numero}): ${(result.errBody || '').slice(0, 200)}`
        );
        return { sent: false, reason: `http_${result.status}` };
      }

      console.log(`[Evolution API] Mensagem enviada para ${phone} sobre pedido ${order.numero} (${novoStatus})`);
      return { sent: true };
    } catch (error: any) {
      console.error('[Evolution API] Falha ao enviar notificação de status:', error?.message || error);
      return { sent: false, reason: 'network_error' };
    }
  },

  async notifyPaymentStatus(orderId: string, novoStatusPagamento: string): Promise<{ sent: boolean; reason?: string }> {
    try {
      if (novoStatusPagamento !== 'SINAL_PAGO' && novoStatusPagamento !== 'PAGO_INTEGRAL') {
        return { sent: false, reason: 'payment_status_not_notifiable' };
      }

      const dedupKey = `payment:${orderId}:${novoStatusPagamento}`;
      const now = Date.now();
      const lastSentAt = recentNotifications.get(dedupKey);
      if (lastSentAt && now - lastSentAt < DEDUP_WINDOW_MS) {
        console.log(`[Evolution API] Notificação de pagamento duplicada ignorada (${dedupKey}).`);
        return { sent: false, reason: 'duplicate_suppressed' };
      }

      const settings = await prisma.storeSettings.findUnique({
        where: { id: 'default' },
      });

      if (!settings || !settings.notificarWhatsAppStatus) {
        return { sent: false, reason: 'notifications_disabled' };
      }

      const evoUrl = (process.env.EVOLUTION_API_URL || settings.evolutionApiUrl || '').trim();
      const evoKey = (process.env.EVOLUTION_API_KEY || settings.evolutionApiKey || '').trim();
      const instance = (settings.evolutionInstance || '').trim();

      if (!evoUrl || !evoKey || !instance) {
        return { sent: false, reason: 'evolution_not_configured' };
      }

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { cliente: true, itens: true },
      });

      if (!order || !order.cliente.telefone) {
        return { sent: false, reason: 'missing_phone' };
      }

      const nomeLoja = settings.nomeLoja || 'nossa loja';
      const percentualSinal = settings.percentualSinal ?? 50;
      const totalFmt = formatBRL(order.total);
      const sinalFmt = formatBRL(order.valorSinal);
      const restante = Math.max(0, Math.round((order.total - order.valorSinal) * 100) / 100);
      const restanteFmt = formatBRL(restante);

      const trackingUrl = buildTrackingUrl(order.trackingToken);
      const trackingLine = trackingUrl ? `\n\n📍 *Acompanhe seu pedido ao vivo:*\n${trackingUrl}` : '';

      let mensagem = '';
      if (novoStatusPagamento === 'SINAL_PAGO') {
        mensagem =
          `Olá, *${order.cliente.nome}*!\n\n` +
          `✅ *Pagamento do Sinal Confirmado!*\n` +
          `Recebemos o sinal de *${percentualSinal}%* referente ao seu pedido *${order.numero}* (*${nomeLoja}*).\n\n` +
          `💰 *Resumo do Pagamento:*\n` +
          `• Total do pedido: ${totalFmt}\n` +
          `• Sinal recebido (${percentualSinal}%): ${sinalFmt}\n` +
          `• Saldo restante: ${restanteFmt}` +
          trackingLine +
          `\n\nMuito obrigado! Qualquer dúvida estamos à disposição!`;
      } else {
        mensagem =
          `Olá, *${order.cliente.nome}*!\n\n` +
          `🎉✅ *Pagamento Integral (100%) Confirmado!*\n` +
          `Recebemos o pagamento total de *${totalFmt}* referente ao seu pedido *${order.numero}* (*${nomeLoja}*).\n\n` +
          `Seu pedido está *100% quitado*!` +
          trackingLine +
          `\n\nMuito obrigado pela preferência! Qualquer dúvida estamos à disposição!`;
      }

      const phone = formatWhatsAppPhone(order.cliente.telefone);
      recentNotifications.set(dedupKey, now);
      pruneDedupMap(now);

      const result = await sendTextMessage(evoUrl, evoKey, instance, phone, mensagem);
      if (!result.ok) {
        recentNotifications.delete(dedupKey);
        console.error(
          `[Evolution API] Falha HTTP ${result.status} ao enviar confirmação de pagamento para ${phone} (pedido ${order.numero}): ${(result.errBody || '').slice(0, 200)}`
        );
        return { sent: false, reason: `http_${result.status}` };
      }

      console.log(
        `[Evolution API] Confirmação de pagamento enviada para ${phone} sobre pedido ${order.numero} (${novoStatusPagamento})`
      );
      return { sent: true };
    } catch (error: any) {
      console.error('[Evolution API] Falha ao enviar notificação de pagamento:', error?.message || error);
      return { sent: false, reason: 'network_error' };
    }
  },

  async sendDirectMessage(rawPhone: string, text: string): Promise<{ sent: boolean; reason?: string }> {
    try {
      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
      const evoUrl = (process.env.EVOLUTION_API_URL || settings?.evolutionApiUrl || '').trim();
      const evoKey = (process.env.EVOLUTION_API_KEY || settings?.evolutionApiKey || '').trim();
      const instance = (settings?.evolutionInstance || 'doceria-bot').trim();

      if (!evoUrl || !evoKey || !instance) {
        return { sent: false, reason: 'evolution_not_configured' };
      }

      const phone = formatWhatsAppPhone(rawPhone);
      if (phone.length < 10) {
        return { sent: false, reason: 'invalid_phone' };
      }

      const result = await sendTextMessage(evoUrl, evoKey, instance, phone, text);
      if (!result.ok) {
        console.error(
          `[Evolution API] Falha HTTP ${result.status} ao enviar mensagem direta para ${phone}: ${(result.errBody || '').slice(0, 200)}`
        );
        return { sent: false, reason: `http_${result.status}` };
      }

      console.log(`[Evolution API] Mensagem direta enviada para ${phone}`);
      return { sent: true };
    } catch (error: any) {
      console.error('[Evolution API] Falha ao enviar mensagem direta:', error?.message || error);
      return { sent: false, reason: 'network_error' };
    }
  },

  async notifyRefundCompleted(orderId: string): Promise<{ sent: boolean; reason?: string }> {
    try {
      const dedupKey = `refund:${orderId}`;
      const now = Date.now();
      const lastSentAt = recentNotifications.get(dedupKey);
      if (lastSentAt && now - lastSentAt < DEDUP_WINDOW_MS) {
        return { sent: false, reason: 'duplicate_suppressed' };
      }

      const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
      if (!settings || !settings.notificarWhatsAppStatus) {
        return { sent: false, reason: 'notifications_disabled' };
      }

      const evoUrl = (process.env.EVOLUTION_API_URL || settings.evolutionApiUrl || '').trim();
      const evoKey = (process.env.EVOLUTION_API_KEY || settings.evolutionApiKey || '').trim();
      const instance = (settings.evolutionInstance || '').trim();
      if (!evoUrl || !evoKey || !instance) {
        return { sent: false, reason: 'evolution_not_configured' };
      }

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { cliente: true },
      });
      if (!order || !order.cliente.telefone) {
        return { sent: false, reason: 'missing_phone' };
      }

      const nomeLoja = settings.nomeLoja || 'nossa loja';
      const valorFmt = formatBRL(order.valorDevolucao || 0);
      const mensagem =
        `Olá, *${order.cliente.nome}*!\n\n` +
        `✅ *Devolução / Estorno Realizado!*\n` +
        `Confirmamos a devolução do valor de *${valorFmt}* referente ao pedido cancelado *${order.numero}* (*${nomeLoja}*).\n` +
        (order.chavePixEstorno ? `\n🔑 *Chave Pix utilizada:* ${order.chavePixEstorno}` : '') +
        (order.estornoObs ? `\n📝 *Referência:* ${order.estornoObs}` : '') +
        `\n\nQualquer dúvida estamos sempre à disposição!`;

      const phone = formatWhatsAppPhone(order.cliente.telefone);
      recentNotifications.set(dedupKey, now);
      pruneDedupMap(now);

      const result = await sendTextMessage(evoUrl, evoKey, instance, phone, mensagem);
      if (!result.ok) {
        recentNotifications.delete(dedupKey);
        return { sent: false, reason: `http_${result.status}` };
      }

      console.log(`[Evolution API] Confirmação de estorno enviada para ${phone} (pedido ${order.numero})`);
      return { sent: true };
    } catch (error: any) {
      console.error('[Evolution API] Falha ao enviar notificação de estorno:', error?.message || error);
      return { sent: false, reason: 'network_error' };
    }
  },
};
