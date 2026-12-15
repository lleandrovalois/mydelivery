import { Request, Response } from 'express';
import { prisma } from '../db.js';
import { trackingSseService } from '../services/trackingSseService.js';

export function buildPublicBaseUrl(): string {
  return (process.env.CORS_ORIGIN || 'https://delivery.klynner.com.br')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');
}

export function buildTrackingUrl(token?: string | null): string | null {
  if (!token) return null;
  return `${buildPublicBaseUrl()}/acompanhar/${token}`;
}

export async function buildTrackingPayload(token: string) {
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { trackingToken: token },
      include: {
        cliente: { select: { nome: true, endereco: true } },
        entregador: { select: { nome: true } },
        itens: {
          select: {
            nomeProduto: true,
            unidade: true,
            quantidade: true,
            subtotal: true,
          },
        },
      },
    }),
    prisma.storeSettings.findUnique({ where: { id: 'default' } }),
  ]);

  if (!order) return null;

  const firstName = String(order.cliente.nome || 'Cliente').trim().split(/\s+/)[0];
  const driverFirstName = order.entregador?.nome
    ? String(order.entregador.nome).trim().split(/\s+/)[0]
    : null;

  const showLiveLocation =
    order.status === 'PRONTO_ENTREGA' &&
    order.tipoEntrega === 'ENTREGA' &&
    order.driverLat !== null &&
    order.driverLng !== null;

  return {
    numero: order.numero,
    status: order.status,
    tipoEntrega: order.tipoEntrega,
    enderecoEntrega:
      order.tipoEntrega === 'ENTREGA' ? order.enderecoEntrega || order.cliente.endereco || null : null,
    dataHoraEntrega: order.dataHoraEntrega,
    despachadoEm: order.despachadoEm,
    entregueEm: order.entregueEm,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    subtotal: order.subtotal,
    taxaEntrega: order.taxaEntrega,
    total: order.total,
    valorSinal: order.valorSinal,
    formaPagamento: order.formaPagamento,
    statusPagamento: order.statusPagamento,
    valorDevolucao: order.valorDevolucao || 0,
    temChavePixEstorno: Boolean(order.chavePixEstorno),
    estornadoEm: order.estornadoEm,
    canceladoEm: order.canceladoEm,
    clientePrimeiroNome: firstName,
    entregadorPrimeiroNome: driverFirstName,
    localizacaoEntregador: showLiveLocation
      ? {
          lat: order.driverLat,
          lng: order.driverLng,
          updatedAt: order.driverLocAt,
        }
      : null,
    itens: order.itens,
    loja: {
      nomeLoja: settings?.nomeLoja || 'Nossa Loja',
      subtituloLoja: settings?.subtituloLoja || 'Acompanhamento de Pedido',
      telefoneLoja: settings?.telefoneLoja || '',
      percentualSinal: settings?.percentualSinal ?? 50,
      chavePix: order.statusPagamento === 'PENDENTE' ? settings?.chavePix || '' : '',
    },
  };
}

export async function emitTrackingUpdate(trackingToken?: string | null) {
  if (!trackingToken) return;
  try {
    const payload = await buildTrackingPayload(trackingToken);
    if (payload) {
      trackingSseService.publish(trackingToken, 'TRACKING_UPDATED', payload);
    }
  } catch (err) {
    console.error('[Tracking SSE] Falha ao emitir atualização:', err);
  }
}

export const trackingController = {
  async obterPorToken(req: Request, res: Response) {
    try {
      const token = String(req.params.token || '').trim();
      if (token.length < 16) {
        return res.status(404).json({ error: 'Link de acompanhamento inválido.' });
      }
      const payload = await buildTrackingPayload(token);
      if (!payload) {
        return res.status(404).json({ error: 'Pedido não encontrado para este link.' });
      }
      return res.json(payload);
    } catch (error) {
      console.error('Erro ao consultar acompanhamento do pedido:', error);
      return res.status(500).json({ error: 'Erro ao carregar acompanhamento do pedido' });
    }
  },

  async streamPorToken(req: Request, res: Response) {
    try {
      const token = String(req.params.token || '').trim();
      if (token.length < 16) {
        return res.status(404).end();
      }
      const exists = await prisma.order.findUnique({
        where: { trackingToken: token },
        select: { id: true },
      });
      if (!exists) {
        return res.status(404).end();
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      trackingSseService.subscribe(token, res);
      res.write(`event: CONNECTED\ndata: ${JSON.stringify({ ok: true })}\n\n`);

      const hb = setInterval(() => {
        try {
          res.write(': heartbeat\n\n');
        } catch {
          clearInterval(hb);
          trackingSseService.unsubscribe(token, res);
        }
      }, 25000);

      req.on('close', () => {
        clearInterval(hb);
        trackingSseService.unsubscribe(token, res);
      });
    } catch {
      res.status(500).end();
    }
  },
};
