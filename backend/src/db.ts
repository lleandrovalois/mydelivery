import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

export async function initDatabase(): Promise<void> {
  try {
    await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
    await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
    await prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
    await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
    console.log('[DB] SQLite inicializado em modo WAL com busy_timeout=5000ms.');
  } catch (err) {
    console.error('[DB] Aviso ao configurar PRAGMAs do SQLite:', err);
  }

  // Backfill idempotente do histórico de endereços e enderecoEntrega em pedidos antigos
  try {
    const clients = await prisma.client.findMany({
      where: { endereco: { not: null } },
      include: { enderecos: { select: { id: true } } },
    });

    for (const c of clients) {
      const addr = String(c.endereco || '').trim();
      if (addr.length >= 3 && !/^(retirada|balc[aã]o|retirar|n[aã]o informado)/i.test(addr) && c.enderecos.length === 0) {
        await prisma.clientAddress.create({
          data: {
            clienteId: c.id,
            endereco: addr,
            lastUsedAt: c.updatedAt || new Date(),
          },
        });
      }
    }

    const legacyOrders = await prisma.order.findMany({
      where: { tipoEntrega: 'ENTREGA', enderecoEntrega: null },
      include: { cliente: { select: { endereco: true } } },
    });

    for (const ord of legacyOrders) {
      const addr = String(ord.cliente?.endereco || '').trim();
      if (addr.length >= 3) {
        await prisma.order.update({
          where: { id: ord.id },
          data: { enderecoEntrega: addr },
        });
      }
    }

    // Backfill idempotente de trackingToken para pedidos existentes sem token de acompanhamento
    const ordersWithoutTracking = await prisma.order.findMany({
      where: { trackingToken: null },
      select: { id: true },
    });
    for (const ord of ordersWithoutTracking) {
      await prisma.order.update({
        where: { id: ord.id },
        data: { trackingToken: crypto.randomBytes(16).toString('hex') },
      });
    }
  } catch (err) {
    console.error('[DB] Aviso ao migrar histórico inicial de endereços:', err);
  }
}
