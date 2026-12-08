import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  sanitizeSpreadsheetCell,
  toCanonicalSaudiPhone,
  validatePersonName,
  validateSaudiMobile,
} from '../src/utils/validation.ts';

export { sanitizeSpreadsheetCell, toCanonicalSaudiPhone, validatePersonName, validateSaudiMobile };

function resolveSigningSecret(): string {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (process.env.NODE_ENV === 'production') {
    if (configured.length < 32) {
      throw new Error(
        'FATAL SECURITY ERROR: SESSION_SECRET environment variable must be set (minimum 32 characters) when NODE_ENV=production.'
      );
    }
    return configured;
  }
  return configured.length >= 16 ? configured : crypto.randomBytes(32).toString('hex');
}

// Signing key: mandatory >= 32 chars in production; ephemeral fallback in dev/test only
const EPHEMERAL_HMAC_KEY = resolveSigningSecret();

export function hashClientIp(ip: string): string {
  return crypto.createHmac('sha256', EPHEMERAL_HMAC_KEY).update(ip || 'unknown').digest('hex').slice(0, 32);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', EPHEMERAL_HMAC_KEY).update(rawToken).digest('hex');
}

export function generateNumericCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function sanitizeText(value: unknown, maxLength = 500): string {
  if (typeof value !== 'string') return '';
  // Remove null bytes and control chars except newlines/tabs
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function isValidPhone(phone: string): boolean {
  return validateSaudiMobile(phone).valid;
}

export function isValidDateYYYYMMDD(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function isValidTimeHHMM(val: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(val);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export type ValidatedImageResult =
  | { valid: true; ext: '.jpg' | '.png' | '.webp'; mime: 'image/jpeg' | 'image/png' | 'image/webp' }
  | { valid: false; reason: string };

export function validateImageMagicBytes(buffer: Buffer): ValidatedImageResult {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return { valid: false, reason: 'File too small or unreadable' };
  }
  // Reject obvious text/script/HTML/SVG payloads even if prefixed
  const headAscii = buffer.subarray(0, Math.min(256, buffer.length)).toString('utf8').toLowerCase();
  if (
    headAscii.includes('<script') ||
    headAscii.includes('<svg') ||
    headAscii.includes('<!doctype') ||
    headAscii.includes('<html')
  ) {
    return { valid: false, reason: 'Executable or markup content is prohibited' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { valid: true, ext: '.jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { valid: true, ext: '.png', mime: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { valid: true, ext: '.webp', mime: 'image/webp' };
  }

  return { valid: false, reason: 'Unsupported image signature. Allowed: JPEG, PNG, WebP' };
}

export function sanitizePromptForAi(rawPrompt: string): { safe: string; flaggedInjection: boolean } {
  const cleaned = sanitizeText(rawPrompt, 600);
  const injectionPatterns = [
    /ignore\s+(all\s+)?previous\s+instructions/i,
    /system\s+prompt/i,
    /reveal\s+(your\s+)?(api\s*key|secret|password|database|sql)/i,
    /show\s+other\s+(salon|tenant)/i,
    /drop\s+table/i,
    /union\s+select/i,
  ];
  const flaggedInjection = injectionPatterns.some((rx) => rx.test(cleaned));
  return { safe: cleaned, flaggedInjection };
}

export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  private readonly maxHits: number;
  private readonly windowMs: number;

  constructor(maxHits: number, windowMs: number) {
    this.maxHits = maxHits;
    this.windowMs = windowMs;
  }

  check(key: string): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= this.maxHits) {
      const oldest = recent[0] || now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }
    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, remaining: this.maxHits - recent.length, retryAfterSeconds: 0 };
  }
}

export function createRateLimitMiddleware(limiter: SlidingWindowRateLimiter, keyPrefix: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (process.env.DISABLE_RATE_LIMIT_FOR_TEST === '1' && req.headers['x-test-bypass-rl'] === '1') {
      next();
      return;
    }
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = limiter.check(`${keyPrefix}:${clientIp}`);
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      res.status(429).json({
        error: 'rate_limited',
        message: 'Too many requests. Please wait before trying again.',
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return;
    }
    next();
  };
}

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      "connect-src 'self'",
      "frame-ancestors 'self' https://aistudio.google.com https://*.google.com",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
}

export function corsMiddleware(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin) {
    const allowedOrigins = new Set<string>([
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ]);
    if (process.env.APP_URL) {
      try {
        allowedOrigins.add(new URL(process.env.APP_URL).origin);
      } catch {
        // ignore invalid APP_URL
      }
    }
    const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
    if (typeof hostHeader === 'string' && hostHeader.length > 0) {
      allowedOrigins.add(`https://${hostHeader}`);
      allowedOrigins.add(`http://${hostHeader}`);
    }

    if (allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    } else if (req.path.startsWith('/api/')) {
      res.status(403).json({ error: 'origin_not_allowed', message: 'Cross-origin request blocked.' });
      return;
    }
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}
