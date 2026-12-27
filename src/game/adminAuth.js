// The admin view's login (designer change 2026-12-27). Only a verifier is stored (PBKDF2-HMAC-SHA256 of "username:password"),
// so the password cannot be read from the source. The check runs in the browser: somebody who edits the JS can get round it.
export const ADMIN_VERIFIER = Object.freeze({
  salt: '5b6d73c195b4e4b3f7453496521fffdc',
  hash: '27666a6a38a1951310d4950a00253b6df784892ce9d2166466a49ae832b51b0d',
  iterations: 210000,
});

const fromHex = (hex) => Uint8Array.from({ length: hex.length / 2 }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16));

/** Compares two byte arrays without stopping at the first difference. */
export function sameBytes(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Does this username and password give the verifier's hash? Throws where WebCrypto is missing (a plain http page). */
export async function verifyLogin(username, password, verifier = ADMIN_VERIFIER, subtle = globalThis.crypto?.subtle) {
  const key = await subtle.importKey('raw', new TextEncoder().encode(`${username}:${password}`), 'PBKDF2', false, ['deriveBits']);
  const want = fromHex(verifier.hash);
  const got = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(verifier.salt), iterations: verifier.iterations }, key, want.length * 8);
  return sameBytes(new Uint8Array(got), want);
}

/** Milliseconds to wait after this many wrong tries in a row: none for the first two, then 1 s, 2 s, 4 s ... at most 30 s. */
export const loginDelay = (failures) => (failures < 3 ? 0 : Math.min(30000, 1000 * 2 ** (failures - 3)));

const KEY = 'sandfall.admin';
/** The unlock, remembered for this browser tab only (sessionStorage; in memory if storage is unavailable). */
export function createUnlock(storage = () => globalThis.sessionStorage) {
  let on = false;
  try { on = storage().getItem(KEY) === '1'; } catch { /* storage unavailable */ }
  return {
    get on() { return on; },
    set(v) {
      on = !!v;
      try { if (on) storage().setItem(KEY, '1'); else storage().removeItem(KEY); } catch { /* storage unavailable */ }
    },
  };
}
