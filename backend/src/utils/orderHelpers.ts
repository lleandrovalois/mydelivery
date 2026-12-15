import { prisma } from '../db.js';

export interface BairroTaxa {
  bairro: string;
  taxa: number;
}

export function normalizeText(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function parseTaxasPorBairro(raw?: string | null): BairroTaxa[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry: any) => ({
        bairro: String(entry?.bairro || '').trim(),
        taxa: Number(entry?.taxa),
      }))
      .filter((e) => e.bairro.length > 0 && Number.isFinite(e.taxa) && e.taxa >= 0);
  } catch {
    return [];
  }
}

export function resolveDeliveryFee(
  tipoEntrega: string,
  endereco: string | null | undefined,
  defaultFee: number,
  taxasRaw?: string | null
): number {
  if (String(tipoEntrega).toUpperCase() === 'RETIRADA') {
    return 0;
  }
  const taxas = parseTaxasPorBairro(taxasRaw);
  const normAddr = normalizeText(endereco || '');
  if (normAddr && taxas.length > 0) {
    // Match longest neighborhood name first to avoid partial collisions
    const sorted = [...taxas].sort((a, b) => b.bairro.length - a.bairro.length);
    for (const item of sorted) {
      if (normAddr.includes(normalizeText(item.bairro))) {
        return item.taxa;
      }
    }
  }
  return Number.isFinite(defaultFee) && defaultFee >= 0 ? defaultFee : 0;
}

export function computeDeposit(total: number, percentualSinal?: number | null): number {
  const pct =
    percentualSinal !== undefined && percentualSinal !== null && Number.isFinite(Number(percentualSinal))
      ? Math.min(100, Math.max(0, Number(percentualSinal)))
      : 50;
  return Math.round(total * (pct / 100) * 100) / 100;
}

export function computePaidAmount(order: {
  total: number;
  valorSinal: number;
  statusPagamento: string;
}): number {
  if (order.statusPagamento === 'PAGO_INTEGRAL') {
    return Math.max(0, Math.round(Number(order.total || 0) * 100) / 100);
  }
  if (order.statusPagamento === 'SINAL_PAGO') {
    return Math.max(0, Math.round(Number(order.valorSinal || 0) * 100) / 100);
  }
  return 0;
}

export function formatNowBr(): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function buildExactPhoneVariants(rawPhone: string): string[] {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return [];

  const set = new Set<string>();
  set.add(digits);

  const without55 = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  const with55 = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;

  set.add(without55);
  set.add(with55);

  if (without55.length === 10) {
    const with9 = `${without55.slice(0, 2)}9${without55.slice(2)}`;
    set.add(with9);
    set.add(`55${with9}`);
  } else if (without55.length === 11 && without55[2] === '9') {
    const without9 = `${without55.slice(0, 2)}${without55.slice(3)}`;
    set.add(without9);
    set.add(`55${without9}`);
  }

  return Array.from(set);
}

export async function getNextOrderSequence(): Promise<number> {
  const existing = await prisma.order.findMany({
    select: { numero: true },
  });
  let maxNum = 0;
  for (const row of existing) {
    const parsed = parseInt(String(row.numero || '').replace(/\D/g, ''), 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }
  return maxNum + 1;
}

export function formatOrderNumber(seq: number): string {
  return `#${String(seq).padStart(3, '0')}`;
}

export async function createOrderWithUniqueNumber<T>(
  creator: (numero: string) => Promise<T>,
  maxRetries = 5
): Promise<T> {
  let seq = await getNextOrderSequence();
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const numero = formatOrderNumber(seq + attempt);
    try {
      return await creator(numero);
    } catch (err: any) {
      const isUniqueNumero =
        err?.code === 'P2002' &&
        (Array.isArray(err?.meta?.target)
          ? err.meta.target.includes('numero')
          : String(err?.meta?.target || '').includes('numero'));
      if (isUniqueNumero && attempt < maxRetries - 1) {
        seq = await getNextOrderSequence();
        continue;
      }
      throw err;
    }
  }
  throw new Error('Não foi possível gerar número único para o pedido após tentativas.');
}

export const MAX_SAVED_ADDRESSES = 10;
export const DEFAULT_RECENT_ADDRESSES_LIMIT = 5;

export function formatBRL(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `R$ ${safe.toFixed(2).replace('.', ',')}`;
}

export function cleanAddressText(raw?: string | null): string {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

export function isValidDeliveryAddress(raw?: string | null): boolean {
  const addr = cleanAddressText(raw);
  if (addr.length < 3) return false;
  const norm = normalizeText(addr);
  if (
    /^(retirada|retirar|balcao|na loja|no balcao|nao informado|nenhum|n\/a|-+)$/.test(norm) ||
    norm.startsWith('retirada no balcao') ||
    norm.startsWith('retirar no balcao')
  ) {
    return false;
  }
  return true;
}

export async function recordClientAddress(
  clienteId: string,
  rawAddress?: string | null
): Promise<string | null> {
  const cleaned = cleanAddressText(rawAddress);
  if (!isValidDeliveryAddress(cleaned)) return null;

  const targetNorm = normalizeText(cleaned);
  const existingList = await prisma.clientAddress.findMany({
    where: { clienteId },
    orderBy: { lastUsedAt: 'desc' },
  });

  const matched = existingList.find((item) => normalizeText(item.endereco) === targetNorm);
  if (matched) {
    await prisma.clientAddress.update({
      where: { id: matched.id },
      data: {
        endereco: cleaned,
        lastUsedAt: new Date(),
      },
    });
  } else {
    await prisma.clientAddress.create({
      data: {
        clienteId,
        endereco: cleaned,
        lastUsedAt: new Date(),
      },
    });
  }

  // Mantém no máximo MAX_SAVED_ADDRESSES endereços mais recentes por cliente
  const allAfter = await prisma.clientAddress.findMany({
    where: { clienteId },
    orderBy: { lastUsedAt: 'desc' },
    select: { id: true },
  });
  if (allAfter.length > MAX_SAVED_ADDRESSES) {
    const toDelete = allAfter.slice(MAX_SAVED_ADDRESSES).map((a) => a.id);
    await prisma.clientAddress.deleteMany({
      where: { id: { in: toDelete } },
    });
  }

  // Atualiza o campo legado client.endereco com o mais recente apenas como fallback
  await prisma.client.update({
    where: { id: clienteId },
    data: { endereco: cleaned },
  });

  return cleaned;
}

export async function getClientRecentAddresses(
  clienteId: string,
  fallbackEndereco?: string | null,
  limit = DEFAULT_RECENT_ADDRESSES_LIMIT
): Promise<string[]> {
  const rows = await prisma.clientAddress.findMany({
    where: { clienteId },
    orderBy: { lastUsedAt: 'desc' },
    take: limit,
  });

  const list = rows.map((r) => r.endereco).filter((a) => isValidDeliveryAddress(a));
  if (list.length === 0 && isValidDeliveryAddress(fallbackEndereco)) {
    return [cleanAddressText(fallbackEndereco)];
  }
  return list;
}

export function extractOrderNumberInt(raw?: string | null): number | null {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}
