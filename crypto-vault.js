(() => {
  'use strict';

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const PBKDF2_ITERATIONS = 210000;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;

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

  function toHex(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let hex = '';
    for (let i = 0; i < arr.length; i++) hex += arr[i].toString(16).padStart(2, '0');
    return hex;
  }

  // Constant-time equality check to prevent character-by-character timing leaks
  function constantTimeEqual(a, b) {
    const arrA = a instanceof Uint8Array ? a : encoder.encode(String(a || ''));
    const arrB = b instanceof Uint8Array ? b : encoder.encode(String(b || ''));
    const maxLen = Math.max(arrA.length, arrB.length);
    let diff = arrA.length ^ arrB.length;
    for (let i = 0; i < maxLen; i++) {
      const ba = i < arrA.length ? arrA[i] : 0;
      const bb = i < arrB.length ? arrB[i] : 0;
      diff |= ba ^ bb;
    }
    return diff === 0;
  }

  function randomSaltBase64() {
    const salt = new Uint8Array(SALT_BYTES);
    crypto.getRandomValues(salt);
    return toBase64(salt);
  }

  // Derive BOTH an AES-GCM encryption key and a verifier hash from the password + salt
  async function deriveVaultMaterial(password, saltBase64, iterations = PBKDF2_ITERATIONS) {
    const salt = fromBase64(saltBase64);
    const baseKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(String(password)),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      baseKey,
      512 // 256-bit AES key + 256-bit auth verifier
    );
    const full = new Uint8Array(bits);
    const encRaw = full.slice(0, 32);
    const verifierRaw = full.slice(32, 64);

    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      encRaw,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    return {
      cryptoKey,
      encKeyBase64: toBase64(encRaw),
      verifierBytes: verifierRaw,
      verifierBase64: toBase64(verifierRaw),
    };
  }

  async function importAesKeyBase64(b64) {
    const raw = fromBase64(b64);
    return crypto.subtle.importKey(
      'raw',
      raw,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function gzipCompress(uint8) {
    if (typeof CompressionStream !== 'function') return null;
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    writer.write(uint8);
    writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function gzipDecompress(uint8) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('Trình duyệt không hỗ trợ giải nén gzip.');
    }
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(uint8);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function encryptJSON(obj, cryptoKey) {
    const iv = new Uint8Array(IV_BYTES);
    crypto.getRandomValues(iv);
    let plaintext = encoder.encode(JSON.stringify(obj));
    let compressed = false;
    try {
      const gz = await gzipCompress(plaintext);
      if (gz && gz.byteLength < plaintext.byteLength) {
        plaintext = gz;
        compressed = true;
      }
    } catch {}
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cryptoKey, plaintext);
    return {
      v: compressed ? 2 : 1,
      alg: 'AES-256-GCM',
      gz: compressed,
      iv: toBase64(iv),
      ct: toBase64(new Uint8Array(ct)),
    };
  }

  async function decryptJSON(envelope, cryptoKey) {
    if (!envelope || !envelope.iv || !envelope.ct) {
      throw new Error('Gói dữ liệu mã hóa không hợp lệ.');
    }
    const iv = fromBase64(envelope.iv);
    const ct = fromBase64(envelope.ct);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cryptoKey, ct);
    let bytes = new Uint8Array(pt);
    if (envelope.gz || envelope.v === 2) {
      bytes = await gzipDecompress(bytes);
    }
    return JSON.parse(decoder.decode(bytes));
  }

  // Lightweight SHA-256 proof-of-work delay for anti-bot brute-force resistance
  async function solveMicroPow(seed, difficultyZeros = 3) {
    const targetPrefix = '0'.repeat(difficultyZeros);
    const maxTries = 120000;
    for (let nonce = 0; nonce < maxTries; nonce++) {
      const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${seed}:${nonce}`));
      const hex = toHex(new Uint8Array(digest));
      if (hex.startsWith(targetPrefix)) return nonce;
    }
    return 0;
  }

  // Password strength scorer (0..4)
  function scorePassword(pw) {
    const s = String(pw || '');
    if (!s) return { score: 0, label: 'Chưa nhập' };
    let score = 0;
    if (s.length >= 6) score++;
    if (s.length >= 10) score++;
    if (/[a-z]/.test(s) && /[A-Z]/.test(s)) score++;
    if (/\d/.test(s) && /[^A-Za-z0-9]/.test(s)) score++;
    const labels = ['Rất yếu', 'Yếu', 'Trung bình', 'Khá mạnh', 'Rất mạnh'];
    return { score: Math.min(score, 4), label: labels[Math.min(score, 4)] };
  }

  // Compute exponential lockout duration in ms from failed attempt count
  function getLockoutMs(failCount) {
    if (failCount >= 10) return 60 * 60 * 1000; // 1 hour
    if (failCount >= 7) return 10 * 60 * 1000;  // 10 min
    if (failCount >= 5) return 2 * 60 * 1000;   // 2 min
    if (failCount >= 3) return 30 * 1000;       // 30 sec
    return 0;
  }

  window.VaultCrypto = {
    PBKDF2_ITERATIONS,
    toBase64,
    fromBase64,
    constantTimeEqual,
    randomSaltBase64,
    deriveVaultMaterial,
    importAesKeyBase64,
    encryptJSON,
    decryptJSON,
    solveMicroPow,
    scorePassword,
    getLockoutMs,
  };
})();
