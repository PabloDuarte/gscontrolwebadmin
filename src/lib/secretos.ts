import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';

function llave() {
  const cruda = process.env.APP_ENCRYPTION_KEY;
  if (!cruda) {
    throw new Error('Falta APP_ENCRYPTION_KEY (32 bytes en base64).');
  }
  const buf = Buffer.from(cruda, 'base64');
  if (buf.length !== 32) {
    throw new Error('APP_ENCRYPTION_KEY debe decodificar a 32 bytes.');
  }
  return buf;
}

/** AES-256-GCM. Formato: iv.tag.ciphertext, todo en base64. */
export function cifrar(texto: string) {
  const iv = randomBytes(12);
  const cifrador = createCipheriv('aes-256-gcm', llave(), iv);
  const cuerpo = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
  const tag = cifrador.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${cuerpo.toString('base64')}`;
}

export function descifrar(payload: string) {
  const [ivB64, tagB64, cuerpoB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !cuerpoB64) {
    throw new Error('Secreto cifrado ilegible.');
  }
  const descifrador = createDecipheriv('aes-256-gcm', llave(), Buffer.from(ivB64, 'base64'));
  descifrador.setAuthTag(Buffer.from(tagB64, 'base64'));
  const plano = Buffer.concat([
    descifrador.update(Buffer.from(cuerpoB64, 'base64')),
    descifrador.final(),
  ]);
  return plano.toString('utf8');
}

export function firmasIguales(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}
