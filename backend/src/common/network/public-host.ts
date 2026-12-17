import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const SMTP_PORTS = new Set([25, 465, 587, 2525]);

export function isAllowedSmtpPort(port: number): boolean {
  return SMTP_PORTS.has(port);
}

export function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a = 0, b = 0] = address.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  if (version === 6) {
    const lower = address.toLowerCase();
    if (lower.startsWith('::ffff:')) return isPrivateAddress(lower.slice(7));
    return (
      lower === '::' || lower === '::1' ||
      lower.startsWith('fc') || lower.startsWith('fd') ||
      lower.startsWith('fe8') || lower.startsWith('fe9') ||
      lower.startsWith('fea') || lower.startsWith('feb')
    );
  }
  return true;
}

/** Resolves the host and returns false if any address is private/internal. */
export async function resolvesToPublicAddress(host: string): Promise<boolean> {
  if (host.toLowerCase() === 'localhost') return false;
  if (isIP(host)) return !isPrivateAddress(host);
  try {
    const records = await lookup(host, { all: true });
    return records.length > 0 && records.every((record) => !isPrivateAddress(record.address));
  } catch {
    return false;
  }
}
