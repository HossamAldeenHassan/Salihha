// صَلِّحها — تشفير رمز قفل الجهاز محليًا (AES-GCM)
/* ---------------- Lock-code encryption (محلي، بصراحة) ----------------
   AES-GCM بمفتاح جهاز محفوظ في نفس المتصفح. ده بيمنع ظهور الرقم كنص صريح
   في البيانات/النسخة الاحتياطية، لكنه مش حماية ضد حد ماسك الجهاز نفسه.
   الحماية الحقيقية: الرقم بيتمسح نهائيًا لحظة التسليم. */
export function createLock(KEY_KEY) {
async function deviceKey() {
  let jwk = localStorage.getItem(KEY_KEY);
  if (jwk) return crypto.subtle.importKey('jwk', JSON.parse(jwk), 'AES-GCM', true, ['encrypt', 'decrypt']);
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  localStorage.setItem(KEY_KEY, JSON.stringify(await crypto.subtle.exportKey('jwk', k)));
  return k;
}
async function encryptLock(plain) {
  if (!plain) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deviceKey(), new TextEncoder().encode(plain));
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a)));
  return { iv: b64(iv), data: b64(data) };
}
async function decryptLock(cipher) {
  if (!cipher) return null;
  const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(cipher.iv) }, await deviceKey(), un(cipher.data));
  return new TextDecoder().decode(plain);
}

return { encryptLock, decryptLock };
}
