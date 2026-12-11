import { generateKeyPairSync, sign, verify } from 'node:crypto';
import { canonicalStringify, sha256String } from './utils.js';

export interface GeneratedKeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
  fingerprint: string;
}

export function generateAuthorityKeyPair(): GeneratedKeyPair {
  const { publicKey, privateKey } = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  return {
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
    fingerprint: publicKeyFingerprint(publicKey),
  };
}

export function publicKeyFingerprint(publicKeyPem: string): string {
  const digest = sha256String(publicKeyPem.trim());
  return `${digest.slice(0, 8)}:${digest.slice(8, 16)}:${digest.slice(16, 24)}:${digest.slice(24, 32)}`;
}

export function signCanonicalPayload(payload: unknown, privateKeyPem: string): string {
  const canonical = Buffer.from(canonicalStringify(payload), 'utf8');
  return sign('sha256', canonical, privateKeyPem).toString('hex');
}

export function verifyCanonicalPayload(
  payload: unknown,
  signatureHex: string,
  publicKeyPem: string,
): boolean {
  if (!signatureHex || !publicKeyPem) {
    return false;
  }
  try {
    const canonical = Buffer.from(canonicalStringify(payload), 'utf8');
    const sigBuf = Buffer.from(signatureHex, 'hex');
    return verify('sha256', canonical, publicKeyPem, sigBuf);
  } catch {
    return false;
  }
}
