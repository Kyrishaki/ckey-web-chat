// Cloudflare Worker Backend for CKEY Chat UI
// Features:
// 1. Server-side password verification (PBKDF2-SHA256 + timing-safe compare)
// 2. Anti-bot & anti-brute-force (per-IP & global exponential lockout + honeypot + optional Turnstile)
// 3. End-to-End Encrypted PC <-> Phone Chat Sync stored in Cloudflare KV (VAULT_KV)
// 4. Authenticated live CKEY balance proxy (bypasses ckey.vn/api/profile CORS safely)
//
// Required secrets (set via `wrangler secret put <NAME>`, NEVER hardcode):
// - AUTH_SALT: random base64 salt (16+ bytes)
// - AUTH_PASS_HASH: base64 PBKDF2-SHA256 hash (100000 iterations, 32 bytes)
// - SESSION_SECRET: random base64 secret (32 bytes) used to sign session tokens
// Optional secrets:
// - TURNSTILE_SECRET_KEY: Cloudflare Turnstile secret key for bot verification
// - CKEY_PROFILE_KEY: default CKEY profile API key for /api/balance

const encoder = new TextEncoder();
const MAX_SYNC_BYTES = 2 * 1024 * 1024; // 2 MB cap per sync payload
const SESSION_TTL_SEC = 7 * 24 * 60 * 60; // 7 days
const SERVER_PBKDF2_ITERS = 100000;

function toBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  if (crypto.subtle && typeof crypto.subtle.timingSafeEqual === 'function') {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function corsHeaders(env, request) {
  const configured = (env.ALLOWED_ORIGIN || '').trim();
  const reqOrigin = request.headers.get('Origin') || '';
  let allowOrigin = configured || '*';
  if (configured && configured.includes(',')) {
    const list = configured.split(',').map((s) => s.trim());
    allowOrigin = list.includes(reqOrigin) ? reqOrigin : list[0];
  }
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CKEY-Key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResp(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...headers,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function readJsonLimited(request, maxBytes) {
  const lenHeader = Number(request.headers.get('content-length') || 0);
  if (lenHeader > maxBytes) {
    throw new Error('PAYLOAD_TOO_LARGE');
  }
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  const text = new TextDecoder().decode(merged);
  return text ? JSON.parse(text) : {};
}

async function derivePasswordHash(password, saltBase64) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: fromBase64(saltBase64),
      iterations: SERVER_PBKDF2_ITERS,
      hash: 'SHA-256',
    },
    key,
    256
  );
  return new Uint8Array(bits);
}

async function hmacSign(dataStr, secretBase64) {
  const key = await crypto.subtle.importKey(
    'raw',
    fromBase64(secretBase64),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(dataStr));
  return toBase64(new Uint8Array(sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function createSessionToken(secretBase64) {
  const payload = {
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
    jti: crypto.randomUUID(),
  };
  const body = toBase64(encoder.encode(JSON.stringify(payload)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const sig = await hmacSign(body, secretBase64);
  return `${body}.${sig}`;
}

async function verifySessionToken(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ') || !env.SESSION_SECRET) return false;
  const token = auth.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [body, sig] = parts;
  const expectedSig = await hmacSign(body, env.SESSION_SECRET);
  if (!timingSafeEqualBytes(encoder.encode(sig), encoder.encode(expectedSig))) return false;
  try {
    const padded = body.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64(padded + '='.repeat(padLen))));
    return Number(payload.exp) > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function getLockoutSeconds(fails) {
  if (fails >= 10) return 3600; // 1 hour
  if (fails >= 7) return 600;   // 10 min
  if (fails >= 5) return 120;   // 2 min
  if (fails >= 3) return 30;    // 30 sec
  return 0;
}

async function getRateState(kv, key) {
  const raw = await kv.get(key, 'json');
  if (!raw || typeof raw !== 'object') return { fails: 0, lockUntil: 0 };
  return { fails: Number(raw.fails) || 0, lockUntil: Number(raw.lockUntil) || 0 };
}

async function recordFail(kv, key, current) {
  const fails = current.fails + 1;
  const lockSec = getLockoutSeconds(fails);
  const lockUntil = lockSec > 0 ? Date.now() + lockSec * 1000 : 0;
  await kv.put(key, JSON.stringify({ fails, lockUntil }), { expirationTtl: 86400 });
  return { fails, lockUntil, lockSec };
}

async function verifyTurnstile(token, secret, ip) {
  if (!secret) return true;
  if (!token) return false;
  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);
  if (ip) form.set('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  return Boolean(data.success);
}

function logEvent(event, meta = {}) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), event, ...meta }));
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(env, request);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

    try {
      // 1. Health & public config
      if (request.method === 'GET' && url.pathname === '/api/health') {
        return jsonResp(
          {
            ok: true,
            authConfigured: Boolean(env.AUTH_SALT && env.AUTH_PASS_HASH && env.SESSION_SECRET),
            turnstileSiteKey: env.TURNSTILE_SITE_KEY || '',
          },
          200,
          cors
        );
      }

      // 2. Login with rate limit + honeypot + Turnstile + constant-time PBKDF2
      if (request.method === 'POST' && url.pathname === '/api/auth/login') {
        if (!env.AUTH_SALT || !env.AUTH_PASS_HASH || !env.SESSION_SECRET) {
          return jsonResp({ ok: false, message: 'Server chưa cài mật khẩu (AUTH_PASS_HASH).' }, 500, cors);
        }

        const ipKey = `rl:ip:${ip}`;
        const globalKey = 'rl:global';
        const [ipState, globalState] = await Promise.all([
          getRateState(env.VAULT_KV, ipKey),
          getRateState(env.VAULT_KV, globalKey),
        ]);
        const now = Date.now();
        const activeLockUntil = Math.max(ipState.lockUntil, globalState.lockUntil > now && globalState.fails >= 15 ? globalState.lockUntil : 0);
        if (activeLockUntil > now) {
          const retryAfter = Math.ceil((activeLockUntil - now) / 1000);
          logEvent('login_locked', { ip, retryAfter });
          return jsonResp(
            { ok: false, message: `Tạm khóa do nhập sai nhiều lần. Thử lại sau ${retryAfter}s.`, retryAfter },
            429,
            cors
          );
        }

        const body = await readJsonLimited(request, 16 * 1024);

        // Honeypot check (bots autofill hidden field)
        if (body.website) {
          await recordFail(env.VAULT_KV, ipKey, { fails: Math.max(ipState.fails, 6), lockUntil: 0 });
          logEvent('honeypot_triggered', { ip });
          return jsonResp({ ok: false, message: 'Yêu cầu bị từ chối.' }, 403, cors);
        }

        // Turnstile check (when configured)
        if (env.TURNSTILE_SECRET_KEY) {
          const human = await verifyTurnstile(body.turnstileToken, env.TURNSTILE_SECRET_KEY, ip);
          if (!human) {
            logEvent('turnstile_failed', { ip });
            return jsonResp({ ok: false, message: 'Xác minh chống bot thất bại.' }, 403, cors);
          }
        }

        const password = String(body.password || '');
        if (!password) {
          return jsonResp({ ok: false, message: 'Vui lòng nhập mật khẩu.' }, 400, cors);
        }

        const derived = await derivePasswordHash(password, env.AUTH_SALT);
        const expected = fromBase64(env.AUTH_PASS_HASH);
        const match = timingSafeEqualBytes(derived, expected);

        if (!match) {
          const updatedIp = await recordFail(env.VAULT_KV, ipKey, ipState);
          await recordFail(env.VAULT_KV, globalKey, globalState);
          logEvent('login_failed', { ip, fails: updatedIp.fails, lockSec: updatedIp.lockSec });
          return jsonResp(
            {
              ok: false,
              message: updatedIp.lockSec > 0
                ? `Mật khẩu sai. Đã khóa ${updatedIp.lockSec}s để chống dò mật khẩu.`
                : 'Mật khẩu không đúng.',
              retryAfter: updatedIp.lockSec,
              fails: updatedIp.fails,
            },
            401,
            cors
          );
        }

        // Clear IP failure counter on success
        await env.VAULT_KV.delete(ipKey);
        const token = await createSessionToken(env.SESSION_SECRET);
        // Ensure a stable server-held vaultSalt exists so PC & Phone derive the same AES-256-GCM key
        let vaultSalt = await env.VAULT_KV.get('vault:salt');
        if (!vaultSalt) {
          const saltBytes = new Uint8Array(16);
          crypto.getRandomValues(saltBytes);
          vaultSalt = toBase64(saltBytes);
          await env.VAULT_KV.put('vault:salt', vaultSalt);
        }
        logEvent('login_success', { ip });
        return jsonResp({ ok: true, token, expiresIn: SESSION_TTL_SEC, vaultSalt }, 200, cors);
      }

      // Authenticated routes below
      const authed = await verifySessionToken(request, env);
      if (!authed) {
        return jsonResp({ ok: false, message: 'Phiên đăng nhập hết hạn hoặc chưa mở khóa.' }, 401, cors);
      }

      // 3. Pull encrypted sync vault
      if (request.method === 'GET' && url.pathname === '/api/sync/pull') {
        const stored = await env.VAULT_KV.get('vault:encrypted', 'json');
        if (!stored) {
          return jsonResp({ ok: true, exists: false, updatedAt: 0, envelope: null }, 200, cors);
        }
        return jsonResp({ ok: true, exists: true, ...stored }, 200, cors);
      }

      // 4. Push encrypted sync vault
      if (request.method === 'POST' && url.pathname === '/api/sync/push') {
        const body = await readJsonLimited(request, MAX_SYNC_BYTES);
        if (!body || !body.envelope || !body.envelope.iv || !body.envelope.ct) {
          return jsonResp({ ok: false, message: 'Thiếu dữ liệu mã hóa (envelope).' }, 400, cors);
        }
        const record = {
          updatedAt: Number(body.updatedAt) || Date.now(),
          version: Number(body.version) || 1,
          device: String(body.device || 'unknown').slice(0, 60),
          envelope: body.envelope,
        };
        await env.VAULT_KV.put('vault:encrypted', JSON.stringify(record));
        logEvent('sync_push', { ip, bytes: JSON.stringify(record).length });
        return jsonResp({ ok: true, updatedAt: record.updatedAt }, 200, cors);
      }

      // 5. Authenticated live CKEY balance proxy
      if (request.method === 'GET' && url.pathname === '/api/balance') {
        const key = request.headers.get('X-CKEY-Key') || env.CKEY_PROFILE_KEY || '';
        if (!key) {
          return jsonResp({ ok: false, message: 'Thiếu CKEY Profile API Key.' }, 400, cors);
        }
        const upstream = await fetch(`https://ckey.vn/api/profile?key=${encodeURIComponent(key)}`, {
          headers: { Accept: 'application/json' },
        });
        const txt = await upstream.text();
        return new Response(txt, {
          status: upstream.status,
          headers: {
            ...cors,
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }

      // 6. Logout / revoke convenience (client clears local token)
      if (request.method === 'POST' && url.pathname === '/api/auth/logout') {
        return jsonResp({ ok: true }, 200, cors);
      }

      return jsonResp({ ok: false, message: 'Not found' }, 404, cors);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        return jsonResp({ ok: false, message: 'Dữ liệu đồng bộ vượt quá giới hạn 2MB.' }, 413, cors);
      }
      logEvent('worker_error', { path: url.pathname, err: String(err) });
      return jsonResp({ ok: false, message: 'Lỗi nội bộ server.' }, 500, cors);
    }
  },
};
