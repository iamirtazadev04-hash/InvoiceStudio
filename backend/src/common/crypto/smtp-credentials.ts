import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function encryptSmtpPassword(password: string, key: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
  return {
    passwordCiphertext: ciphertext.toString('base64'),
    passwordIv: iv.toString('hex'),
    passwordAuthTag: cipher.getAuthTag().toString('hex'),
  };
}

export function decryptSmtpPassword(
  encrypted: { passwordCiphertext: string; passwordIv: string; passwordAuthTag: string },
  key: Buffer,
): string {
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(encrypted.passwordIv, 'hex'));
  decipher.setAuthTag(Buffer.from(encrypted.passwordAuthTag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.passwordCiphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}
