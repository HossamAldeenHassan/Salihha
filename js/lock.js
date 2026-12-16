// صَلِّحها — تشفير رمز قفل الجهاز محليًا (AES-GCM)
/* ---------------- Lock-code encryption (محلي، بصراحة) ----------------
   AES-GCM بمفتاح جهاز محفوظ في نفس المتصفح. ده بيمنع ظهور الرقم كنص صريح
   في البيانات/النسخة الاحتياطية، لكنه مش حماية ضد حد ماسك الجهاز نفسه.
   الحماية الحقيقية: الرقم بيتمسح نهائيًا لحظة التسليم. */
export function createLock(KEY_KEY) {
const hasSubtle = () => !!(globalThis.crypto && globalThis.crypto.subtle);
function assertSubtle() {
  if (!hasSubtle()) throw new Error('WEBCRYPTO_UNAVAILABLE');
}
async function deviceKey() {
  assertSubtle();
  const store = globalThis.localStorage;
  let jwk = store ? store.getItem(KEY_KEY) : null;
  if (jwk) {
    try {
      return await crypto.subtle.importKey('jwk', JSON.parse(jwk), 'AES-GCM', true, ['encrypt', 'decrypt']);
    } catch {
      if (store) store.removeItem(KEY_KEY);
    }
  }
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  if (store) store.setItem(KEY_KEY, JSON.stringify(await crypto.subtle.exportKey('jwk', k)));
  return k;
}
async function encryptLock(plain) {
  if (!plain) return null;
  assertSubtle();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deviceKey(), new TextEncoder().encode(String(plain)));
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a)));
  return { iv: b64(iv), data: b64(data) };
}
async function decryptLock(cipher) {
  if (!cipher || typeof cipher !== 'object') return null;
  if (typeof cipher.iv !== 'string' || typeof cipher.data !== 'string' || !cipher.iv || !cipher.data) {
    throw new Error('INVALID_CIPHER');
  }
  assertSubtle();
  const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(cipher.iv) }, await deviceKey(), un(cipher.data));
  return new TextDecoder().decode(plain);
}

return { encryptLock, decryptLock, hasSubtle };
}
