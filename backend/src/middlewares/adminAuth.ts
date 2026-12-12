import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

const ADMIN_USER = (process.env.ADMIN_USER || 'admin').trim().toLowerCase();
const ADMIN_PASS_HASH = (process.env.ADMIN_PASS_HASH || '').trim();
const ADMIN_PASS_PLAIN = (process.env.ADMIN_PASS || '').trim();
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'delivery_session';
const SESSION_TTL_SEC = 12 * 60 * 60; // 12 horas

interface RateBucket {
  count: number;
  resetAt: number;
}

const loginBuckets = new Map<string, RateBucket>();

function getClientIp(req: Request): string {
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  let bucket = loginBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
  }
  bucket.count += 1;
  loginBuckets.set(ip, bucket);

  if (loginBuckets.size > 1000) {
    for (const [k, v] of loginBuckets.entries()) {
      if (now > v.resetAt) loginBuckets.delete(k);
    }
  }

  return {
    allowed: bucket.count <= 10,
    retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPassword(password: string): boolean {
  if (ADMIN_PASS_HASH && ADMIN_PASS_HASH.includes(':')) {
    const [salt, expectedHex] = ADMIN_PASS_HASH.split(':');
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return safeEqual(derived, expectedHex);
  }
  if (ADMIN_PASS_PLAIN) {
    return safeEqual(password, ADMIN_PASS_PLAIN);
  }
  return false;
}

function createSessionToken(user: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      u: user,
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): { u: string; exp: number } | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!data?.u || !data?.exp) return null;
    if (Math.floor(Date.now() / 1000) > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) result[k] = v;
  }
  return result;
}

function buildCookie(value: string, maxAgeSec: number, req: Request): string {
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || req.secure;
  const attrs = [
    `${SESSION_COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export function getAdminSession(req: Request): { u: string; exp: number } | null {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[SESSION_COOKIE]);
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const session = getAdminSession(req);
  if (!session) {
    return res.status(401).json({
      error: 'Não autenticado',
      message: 'Faça login no painel administrativo para continuar.',
    });
  }
  next();
}

export function handleAdminMe(req: Request, res: Response) {
  const session = getAdminSession(req);
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  return res.json({
    authenticated: Boolean(session),
    user: session?.u || null,
  });
}

export function handleAdminLogin(req: Request, res: Response) {
  const ip = getClientIp(req);
  const rl = checkLoginRateLimit(ip);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      success: false,
      error: `Muitas tentativas de login. Aguarde ${rl.retryAfterSec}s e tente novamente.`,
    });
  }

  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!safeEqual(username, ADMIN_USER) || !verifyPassword(password)) {
    console.warn(`[AUTH] Tentativa de login recusada para "${username}" (${ip})`);
    return res.status(401).json({
      success: false,
      error: 'Usuário ou senha incorretos.',
    });
  }

  const token = createSessionToken(ADMIN_USER);
  res.setHeader('Set-Cookie', buildCookie(token, SESSION_TTL_SEC, req));
  console.log(`[AUTH] Login administrativo autorizado (${ip})`);
  return res.json({ success: true, user: ADMIN_USER });
}

export function handleAdminLogout(req: Request, res: Response) {
  res.setHeader('Set-Cookie', buildCookie('', 0, req));
  return res.json({ success: true });
}
