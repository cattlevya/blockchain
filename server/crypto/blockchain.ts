import fs from 'node:fs';
import path from 'node:path';
import type {
  AuthorityRecord,
  Block,
  BlockEventType,
  BlockPayload,
  BlockValidation,
  ChainValidationReport,
  EvidenceRecord,
  FileIntegrityReport,
} from '../types.js';
import { signCanonicalPayload, verifyCanonicalPayload } from './ecdsa.js';
import { computeAvalanche, canonicalStringify, sha256Buffer, sha256String } from './utils.js';

export interface SignedEnvelope {
  index: number;
  timestamp: string;
  eventType: BlockEventType;
  evidenceCode: string;
  payload: BlockPayload;
  signerId: string;
  previousHash: string;
}

export function buildSignedEnvelope(block: SignedEnvelope): SignedEnvelope {
  return {
    index: block.index,
    timestamp: block.timestamp,
    eventType: block.eventType,
    evidenceCode: block.evidenceCode,
    payload: block.payload,
    signerId: block.signerId,
    previousHash: block.previousHash,
  };
}

export function computeBlockHash(block: Omit<Block, 'hash' | 'miningDurationMs'>): string {
  const blockCore = {
    index: block.index,
    timestamp: block.timestamp,
    eventType: block.eventType,
    evidenceCode: block.evidenceCode,
    payload: block.payload,
    signerId: block.signerId,
    signature: block.signature,
    previousHash: block.previousHash,
    difficulty: block.difficulty,
    nonce: block.nonce,
  };
  return sha256String(canonicalStringify(blockCore));
}

export interface MineBlockInput {
  index: number;
  eventType: BlockEventType;
  evidenceCode: string;
  payload: BlockPayload;
  signer: AuthorityRecord;
  previousHash: string;
  difficulty: number;
  timestamp?: string;
}

export function mineBlock(input: MineBlockInput): Block {
  const timestamp = input.timestamp ?? new Date().toISOString();
  const envelope = buildSignedEnvelope({
    index: input.index,
    timestamp,
    eventType: input.eventType,
    evidenceCode: input.evidenceCode,
    payload: input.payload,
    signerId: input.signer.id,
    previousHash: input.previousHash,
  });

  const signature = signCanonicalPayload(envelope, input.signer.privateKeyPem);
  const targetPrefix = '0'.repeat(Math.max(1, input.difficulty));
  const startedAt = performance.now();

  let nonce = 0;
  let hash = '';
  const baseBlock = {
    ...envelope,
    signature,
    difficulty: input.difficulty,
    nonce: 0,
  };

  while (true) {
    baseBlock.nonce = nonce;
    hash = computeBlockHash(baseBlock);
    if (hash.startsWith(targetPrefix)) {
      break;
    }
    nonce += 1;
  }

  const miningDurationMs = Number((performance.now() - startedAt).toFixed(2));
  return {
    ...baseBlock,
    nonce,
    miningDurationMs,
    hash,
  };
}

/**
 * Re-mines Proof of Work from startIndex onward WITHOUT holding private keys.
 * Used to demonstrate why PoW alone fails if ECDSA P-256 signatures cannot be forged.
 */
export function remineWithoutPrivateKey(blocks: Block[], startIndex: number): Block[] {
  const cloned: Block[] = blocks.map((b) => ({
    ...b,
    payload: { ...b.payload },
  }));

  for (let i = Math.max(0, startIndex); i < cloned.length; i += 1) {
    const blk = cloned[i];
    if (i > 0) {
      blk.previousHash = cloned[i - 1].hash;
    }
    const targetPrefix = '0'.repeat(Math.max(1, blk.difficulty));
    const startedAt = performance.now();
    let nonce = 0;
    let hash = '';
    while (true) {
      blk.nonce = nonce;
      hash = computeBlockHash(blk);
      if (hash.startsWith(targetPrefix)) {
        break;
      }
      nonce += 1;
    }
    blk.hash = hash;
    blk.miningDurationMs = Number((performance.now() - startedAt).toFixed(2));
  }

  return cloned;
}

export function validateSystem(
  blocks: Block[],
  authorities: AuthorityRecord[],
  evidences: EvidenceRecord[],
  vaultDir: string,
): ChainValidationReport {
  const authMap = new Map<string, AuthorityRecord>();
  for (const auth of authorities) {
    authMap.set(auth.id, auth);
  }

  // Evaluate physical file integrity for every registered evidence record.
  const fileReports: FileIntegrityReport[] = evidences.map((ev) => {
    const diskPath = path.join(vaultDir, ev.fileName);
    if (!fs.existsSync(diskPath)) {
      return {
        code: ev.code,
        title: ev.title,
        fileName: ev.fileName,
        caseNumber: ev.caseNumber,
        currentCustodian: ev.currentCustodian,
        expectedSha256: ev.sha256,
        actualSha256: null,
        fileMissing: true,
        intact: false,
        avalanche: null,
        liveFileSize: 0,
      };
    }

    const buf = fs.readFileSync(diskPath);
    const actualSha256 = sha256Buffer(buf);
    const intact = actualSha256 === ev.sha256;
    return {
      code: ev.code,
      title: ev.title,
      fileName: ev.fileName,
      caseNumber: ev.caseNumber,
      currentCustodian: ev.currentCustodian,
      expectedSha256: ev.sha256,
      actualSha256,
      fileMissing: false,
      intact,
      avalanche: intact ? null : computeAvalanche(ev.sha256, actualSha256),
      liveFileSize: buf.length,
    };
  });

  const fileReportMap = new Map<string, FileIntegrityReport>();
  for (const rep of fileReports) {
    fileReportMap.set(rep.code, rep);
  }

  let earlierChainBroken = false;
  let firstBrokenBlockIndex: number | null = null;
  const brokenBlocks: number[] = [];

  const blockValidations: BlockValidation[] = blocks.map((blk, idx) => {
    const reasons: string[] = [];
    const recomputedHash = computeBlockHash(blk);
    const hashValid = recomputedHash === blk.hash;
    if (!hashValid) {
      reasons.push('Hash blok tidak cocok dengan isi blok (indikasi manipulasi on-chain)');
    }

    const expectedPrefix = '0'.repeat(Math.max(1, blk.difficulty));
    const powValid = blk.hash.startsWith(expectedPrefix) && hashValid;
    if (!blk.hash.startsWith(expectedPrefix)) {
      reasons.push(`Prefix Proof of Work ${expectedPrefix} tidak terpenuhi`);
    }

    let prevHashValid = true;
    if (idx === 0) {
      prevHashValid = blk.previousHash === '0'.repeat(64);
      if (!prevHashValid) {
        reasons.push('Previous hash pada Blok Genesis harus 64 digit nol');
      }
    } else {
      const prevBlk = blocks[idx - 1];
      prevHashValid = blk.previousHash === prevBlk.hash;
      if (!prevHashValid) {
        reasons.push(`Tautan previousHash putus terhadap Blok #${prevBlk.index}`);
      }
    }

    const signer = authMap.get(blk.signerId);
    const envelope = buildSignedEnvelope(blk);
    const signatureValid = signer
      ? verifyCanonicalPayload(envelope, blk.signature, signer.publicKeyPem)
      : false;
    if (!signatureValid) {
      reasons.push(`Tanda tangan ECDSA P-256 (${blk.signerId}) tidak sah`);
    }

    // Verify off-chain physical file hash for non-Genesis blocks tied to an evidence item.
    let fileValid = true;
    if (blk.eventType !== 'GENESIS' && blk.evidenceCode !== 'SYSTEM') {
      const fRep = fileReportMap.get(blk.evidenceCode);
      if (!fRep) {
        fileValid = false;
        reasons.push(`Metadata berkas ${blk.evidenceCode} tidak ditemukan`);
      } else {
        if (blk.payload.fileSha256 && blk.payload.fileSha256 !== fRep.expectedSha256) {
          fileValid = false;
          reasons.push(`Hash berkas pada payload Blok #${blk.index} tidak selaras dengan registri`);
        }
        if (!fRep.intact) {
          fileValid = false;
          reasons.push(
            fRep.fileMissing
              ? `Berkas fisik ${fRep.fileName} hilang dari penyimpanan`
              : `Hash SHA-256 berkas fisik ${fRep.fileName} berubah (${fRep.avalanche?.changedHexCount ?? 64}/64 hex berbeda)`,
          );
        }
      }
    }

    const cryptographicBroken = !hashValid || !powValid || !prevHashValid || !signatureValid;
    const cascadeBroken = earlierChainBroken;
    if (cascadeBroken && hashValid && prevHashValid) {
      reasons.push('Terdampak efek domino dari kerusakan blok pendahulu');
    }

    if (cryptographicBroken && firstBrokenBlockIndex === null) {
      firstBrokenBlockIndex = blk.index;
    }
    if (cryptographicBroken || cascadeBroken) {
      earlierChainBroken = true;
    }

    const overallValid = !cryptographicBroken && !cascadeBroken && fileValid;
    if (!overallValid) {
      brokenBlocks.push(blk.index);
    }

    return {
      index: blk.index,
      eventType: blk.eventType,
      evidenceCode: blk.evidenceCode,
      storedHash: blk.hash,
      recomputedHash,
      hashValid,
      powValid,
      prevHashValid,
      cascadeBroken,
      signatureValid,
      fileValid,
      overallValid,
      reasons,
    };
  });

  const intactEvidences = fileReports.filter((f) => f.intact).length;
  const totalEvidences = fileReports.length;
  const tamperedEvidences = totalEvidences - intactEvidences;
  const integrityPercent =
    totalEvidences === 0 ? 100 : Math.round((intactEvidences / totalEvidences) * 100);

  const chainValid = blockValidations.every(
    (v) => v.hashValid && v.powValid && v.prevHashValid && v.signatureValid && !v.cascadeBroken,
  );
  const allFilesIntact = tamperedEvidences === 0;
  const validBlocks = blockValidations.filter((v) => v.overallValid).length;

  return {
    chainValid,
    allFilesIntact,
    systemHealthy: chainValid && allFilesIntact,
    totalBlocks: blocks.length,
    validBlocks,
    brokenBlocks,
    firstBrokenBlockIndex,
    totalEvidences,
    intactEvidences,
    tamperedEvidences,
    integrityPercent,
    blockValidations,
    fileReports,
    checkedAt: new Date().toISOString(),
  };
}
