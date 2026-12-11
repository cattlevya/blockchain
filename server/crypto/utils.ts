import { createHash } from 'node:crypto';
import type { AvalancheDiff, HexDiffCell } from '../types.js';

/**
 * Serializes any JSON-compatible value with recursively sorted object keys
 * so cryptographic hashes and signatures remain deterministic across runs.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalStringify(item)).join(',') + ']';
  }
  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries: string[] = [];
  for (const key of sortedKeys) {
    if (record[key] !== undefined) {
      entries.push(`${JSON.stringify(key)}:${canonicalStringify(record[key])}`);
    }
  }
  return '{' + entries.join(',') + '}';
}

export function sha256Buffer(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

export function sha256String(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

const POPCOUNT_NIBBLE = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

/**
 * Computes hex-level and bit-level Avalanche differences between two 64-char SHA-256 digests.
 */
export function computeAvalanche(expectedHash: string, actualHash: string): AvalancheDiff {
  const normExpected = expectedHash.toLowerCase().padEnd(64, '0').slice(0, 64);
  const normActual = actualHash.toLowerCase().padEnd(64, '0').slice(0, 64);

  const cells: HexDiffCell[] = [];
  let changedHexCount = 0;
  let changedBitCount = 0;

  for (let i = 0; i < 64; i += 1) {
    const eChar = normExpected[i] ?? '0';
    const aChar = normActual[i] ?? '0';
    const changed = eChar !== aChar;
    if (changed) {
      changedHexCount += 1;
    }
    const eVal = Number.parseInt(eChar, 16) || 0;
    const aVal = Number.parseInt(aChar, 16) || 0;
    changedBitCount += POPCOUNT_NIBBLE[(eVal ^ aVal) & 0xf] ?? 0;

    cells.push({
      index: i,
      expected: eChar,
      actual: aChar,
      changed,
    });
  }

  return {
    expectedHash: normExpected,
    actualHash: normActual,
    changedHexCount,
    totalHex: 64,
    changedBitCount,
    totalBits: 256,
    avalanchePercent: Number(((changedBitCount / 256) * 100).toFixed(2)),
    cells,
  };
}
