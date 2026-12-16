import crypto from 'node:crypto';

export interface ScryptCredential {
  salt: string;
  hash: string;
}

export interface ResearcherAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unset';
}

export interface RateLimitEntry {
  failures: number;
  resetAt: number;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_FAILURES_PER_WINDOW = 10;

export function hashPasswordScrypt(password: string, saltHex?: string): ScryptCredential {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPasswordScrypt(password: string, cred: ScryptCredential): boolean {
  if (!password || !cred?.salt || !cred?.hash) return false;
  try {
    const derived = crypto.scryptSync(password, cred.salt, 64);
    const expected = Buffer.from(cred.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeSecretMatch(candidate: string, expected: string): boolean {
  if (!candidate || !expected) return false;
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

export function createResearcherToken(signingSecret: Buffer, now = Date.now()): { token: string; expiresAt: number } {
  const expiresAt = now + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role: 'researcher_admin', exp: expiresAt, nonce }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', signingSecret).update(payload).digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt,
  };
}

export function verifyResearcherToken(token: string, signingSecret: Buffer, now = Date.now()): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto.createHmac('sha256', signingSecret).update(payload).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'researcher_admin' && typeof parsed.exp === 'number' && parsed.exp > now;
  } catch {
    return false;
  }
}

export class ResearcherAuthService {
  private readonly signingSecret: Buffer;
  private readonly getEnvPassword: () => string;
  private claimedCredential: ScryptCredential | null = null;
  private readonly rateLimits = new Map<string, RateLimitEntry>();

  constructor(options?: { getEnvPassword?: () => string; sessionSecret?: string }) {
    this.getEnvPassword = options?.getEnvPassword ?? (() => (process.env.RESEARCHER_MODE_PASSWORD || '').trim());
    const rawSecret = options?.sessionSecret ?? (process.env.RESEARCHER_SESSION_SECRET || '').trim();
    this.signingSecret = rawSecret
      ? crypto.createHash('sha256').update(rawSecret, 'utf8').digest()
      : crypto.randomBytes(32);
  }

  getStatus(): ResearcherAuthStatus {
    if (this.getEnvPassword().length > 0) {
      return { configured: true, source: 'env' };
    }
    if (this.claimedCredential) {
      return { configured: true, source: 'claimed' };
    }
    return { configured: false, source: 'unset' };
  }

  private isRateLimited(clientKey: string, now = Date.now()): boolean {
    const entry = this.rateLimits.get(clientKey);
    if (!entry) return false;
    if (now > entry.resetAt) {
      this.rateLimits.delete(clientKey);
      return false;
    }
    return entry.failures >= MAX_FAILURES_PER_WINDOW;
  }

  private recordFailure(clientKey: string, now = Date.now()): void {
    const entry = this.rateLimits.get(clientKey);
    if (!entry || now > entry.resetAt) {
      this.rateLimits.set(clientKey, { failures: 1, resetAt: now + RATE_WINDOW_MS });
      return;
    }
    entry.failures += 1;
  }

  private clearFailures(clientKey: string): void {
    this.rateLimits.delete(clientKey);
  }

  setupInitialPassword(password: string): { ok: true; token: string; expiresAt: number } | { ok: false; status: number; error: string } {
    if (this.getEnvPassword().length > 0 || this.claimedCredential) {
      return {
        ok: false,
        status: 409,
        error: 'Password Mode Peneliti sudah diatur. Masukkan password yang aktif untuk masuk.',
      };
    }
    const cleaned = typeof password === 'string' ? password.trim() : '';
    if (cleaned.length < 6 || cleaned.length > 128) {
      return {
        ok: false,
        status: 400,
        error: 'Password minimal 6 karakter dan maksimal 128 karakter.',
      };
    }
    this.claimedCredential = hashPasswordScrypt(cleaned);
    const issued = createResearcherToken(this.signingSecret);
    return { ok: true, ...issued };
  }

  verifyPassword(
    password: string,
    clientKey = 'default',
    now = Date.now()
  ): { ok: true; token: string; expiresAt: number } | { ok: false; status: number; error: string; code?: string } {
    if (this.isRateLimited(clientKey, now)) {
      return {
        ok: false,
        status: 429,
        error: 'Terlalu banyak percobaan password gagal. Tunggu beberapa menit sebelum mencoba lagi.',
      };
    }

    const candidate = typeof password === 'string' ? password.trim() : '';
    if (!candidate) {
      return { ok: false, status: 400, error: 'Masukkan password Mode Peneliti terlebih dahulu.' };
    }

    const envPass = this.getEnvPassword();
    if (envPass.length > 0) {
      if (timingSafeSecretMatch(candidate, envPass)) {
        this.clearFailures(clientKey);
        return { ok: true, ...createResearcherToken(this.signingSecret, now) };
      }
      this.recordFailure(clientKey, now);
      return { ok: false, status: 401, error: 'Password Mode Peneliti tidak sesuai.' };
    }

    if (!this.claimedCredential) {
      return {
        ok: false,
        status: 412,
        code: 'SETUP_REQUIRED',
        error: 'Password Mode Peneliti belum diatur pada server.',
      };
    }

    if (verifyPasswordScrypt(candidate, this.claimedCredential)) {
      this.clearFailures(clientKey);
      return { ok: true, ...createResearcherToken(this.signingSecret, now) };
    }

    this.recordFailure(clientKey, now);
    return { ok: false, status: 401, error: 'Password Mode Peneliti tidak sesuai.' };
  }

  verifySessionToken(authHeaderOrToken: string | undefined, now = Date.now()): boolean {
    if (!authHeaderOrToken) return false;
    const raw = authHeaderOrToken.startsWith('Bearer ')
      ? authHeaderOrToken.slice(7).trim()
      : authHeaderOrToken.trim();
    return verifyResearcherToken(raw, this.signingSecret, now);
  }
}
