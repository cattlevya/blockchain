import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  canonicalStringify,
  computeAvalanche,
  sha256String,
} from '../crypto/utils.js';
import {
  generateAuthorityKeyPair,
  signCanonicalPayload,
  verifyCanonicalPayload,
} from '../crypto/ecdsa.js';
import { LedgerStore } from '../store/ledgerStore.js';
import { createApp } from '../app.js';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buktirantai-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('BuktiRantai Cryptographic Core', () => {
  it('canonicalStringify sorts object keys deterministically', () => {
    const a = { b: 2, a: 1, nested: { z: true, m: 'ok' } };
    const b = { nested: { m: 'ok', z: true }, a: 1, b: 2 };
    assert.equal(canonicalStringify(a), canonicalStringify(b));
    assert.equal(sha256String(canonicalStringify(a)), sha256String(canonicalStringify(b)));
  });

  it('ECDSA P-256 verifies genuine signature and rejects tampered payload or wrong key', () => {
    const authA = generateAuthorityKeyPair();
    const authB = generateAuthorityKeyPair();
    const payload = { code: 'BB-2026-001', sha256: 'abc123', custodian: 'PY-01' };

    const sig = signCanonicalPayload(payload, authA.privateKeyPem);
    assert.equal(verifyCanonicalPayload(payload, sig, authA.publicKeyPem), true);
    assert.equal(verifyCanonicalPayload({ ...payload, custodian: 'EVIL' }, sig, authA.publicKeyPem), false);
    assert.equal(verifyCanonicalPayload(payload, sig, authB.publicKeyPem), false);
  });

  it('computeAvalanche detects massive bit flip on 1-byte input change', () => {
    const h1 = sha256String('IP=192.168.10.44 AUTH_FAIL');
    const h2 = sha256String('IP=192.168.10.45 AUTH_FAIL');
    const diff = computeAvalanche(h1, h2);
    assert.equal(diff.totalHex, 64);
    assert.equal(diff.totalBits, 256);
    assert.ok(diff.changedHexCount > 45, `Expected >45 changed hex chars, got ${diff.changedHexCount}`);
    assert.ok(diff.changedBitCount > 80, `Expected >80 flipped bits, got ${diff.changedBitCount}`);
  });
});

describe('BuktiRantai LedgerStore Tamper & Recovery Flows', () => {
  it('detects 1-byte off-chain file tamper and recovers cleanly from snapshot', () => {
    const store = new LedgerStore({ dataDir: makeTempDir(), initialDifficulty: 2 });
    const initial = store.validate();
    assert.equal(initial.systemHealthy, true);
    assert.equal(initial.totalBlocks, 6);
    assert.equal(initial.integrityPercent, 100);

    const tamperRes = store.tamperOffChainFile('BB-2026-002');
    assert.equal(tamperRes.validation.systemHealthy, false);
    assert.equal(tamperRes.validation.allFilesIntact, false);
    assert.equal(tamperRes.validation.tamperedEvidences, 1);
    assert.equal(tamperRes.validation.integrityPercent, 67);

    const brokenRep = tamperRes.validation.fileReports.find((f) => f.code === 'BB-2026-002');
    assert.ok(brokenRep && !brokenRep.intact && brokenRep.avalanche);
    assert.ok(brokenRep.avalanche.changedHexCount > 40);

    const restored = store.restoreOffChainFile('BB-2026-002');
    assert.equal(restored.validation.systemHealthy, true);
    assert.equal(restored.validation.integrityPercent, 100);
  });

  it('detects on-chain cascade tamper and exposes attacker PoW re-mine via failed ECDSA', () => {
    const store = new LedgerStore({ dataDir: makeTempDir(), initialDifficulty: 2 });

    const broken = store.tamperOnChainBlock({
      blockIndex: 1,
      tamperedSummary: 'Bukti dimodifikasi penyerang',
    });
    assert.equal(broken.validation.chainValid, false);
    assert.equal(broken.validation.firstBrokenBlockIndex, 1);
    assert.equal(broken.validation.blockValidations[1].hashValid, false);
    assert.equal(broken.validation.blockValidations[1].signatureValid, false);
    assert.equal(broken.validation.blockValidations[2].cascadeBroken, true);

    const remined = store.simulateAttackerRemine(1);
    assert.equal(remined.validation.blockValidations[1].hashValid, true);
    assert.equal(remined.validation.blockValidations[1].powValid, true);
    assert.equal(remined.validation.blockValidations[2].prevHashValid, true);
    assert.equal(
      remined.validation.blockValidations[1].signatureValid,
      false,
      'ECDSA must still reject forged block payload even after PoW re-mining',
    );
    assert.equal(remined.validation.chainValid, false);

    const restored = store.restoreLedgerSnapshot();
    assert.equal(restored.validation.systemHealthy, true);
    assert.equal(restored.validation.validBlocks, 6);
  });
});

describe('BuktiRantai Express HTTP API Integration', () => {
  it('supports acquisition, custody transfer, and independent verification end-to-end', async () => {
    const { app } = createApp({ dataDir: makeTempDir(), initialDifficulty: 2 });
    const server = app.listen(0);
    const addr = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const ovRes = await fetch(`${baseUrl}/api/overview`);
      assert.equal(ovRes.status, 200);
      const ov = (await ovRes.json()) as {
        validation: { systemHealthy: boolean; totalBlocks: number };
        evidences: Array<{ code: string; sha256: string }>;
      };
      assert.equal(ov.validation.systemHealthy, true);
      assert.equal(ov.validation.totalBlocks, 6);
      assert.equal(ov.evidences.length, 3);

      const form = new FormData();
      form.append('title', 'Log Router Core Integrasi');
      form.append('caseNumber', 'LP/B/900/II/2026/Test');
      form.append('category', 'Log Sistem & Jaringan');
      form.append('location', 'Lab Pengujian');
      form.append('extractionNotes', 'Diekstrak otomatis');
      form.append('signerId', 'PY-01');
      form.append('sampleText', '2026-02-15T04:00:00Z core-rtr test=ok');
      form.append('sampleFileName', 'router_core.log');

      const acqRes = await fetch(`${baseUrl}/api/evidence`, { method: 'POST', body: form });
      assert.equal(acqRes.status, 201);
      const acqBody = (await acqRes.json()) as {
        evidence: { code: string; sha256: string; currentCustodian: string };
        validation: { totalBlocks: number; systemHealthy: boolean };
      };
      assert.equal(acqBody.evidence.code, 'BB-2026-004');
      assert.equal(acqBody.validation.totalBlocks, 7);
      assert.equal(acqBody.validation.systemHealthy, true);

      const trRes = await fetch(`${baseUrl}/api/evidence/BB-2026-004/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toAuthorityId: 'JP-03',
          signerId: 'PY-01',
          location: 'Kejaksaan Agung',
          notes: 'Penyerahan berkas tahap II',
        }),
      });
      assert.equal(trRes.status, 201);
      const trBody = (await trRes.json()) as {
        evidence: { currentCustodian: string };
        validation: { totalBlocks: number };
      };
      assert.equal(trBody.evidence.currentCustodian, 'JP-03');
      assert.equal(trBody.validation.totalBlocks, 8);

      const verOkForm = new FormData();
      verOkForm.append('sha256', acqBody.evidence.sha256);
      const verOkRes = await fetch(`${baseUrl}/api/verify/file`, {
        method: 'POST',
        body: verOkForm,
      });
      assert.equal(verOkRes.status, 200);
      const verOk = (await verOkRes.json()) as { matched: boolean; timeline: unknown[] };
      assert.equal(verOk.matched, true);
      assert.equal(verOk.timeline.length, 2);

      const badHash = 'f'.repeat(64);
      const verBadForm = new FormData();
      verBadForm.append('sha256', badHash);
      verBadForm.append('compareCode', 'BB-2026-004');
      const verBadRes = await fetch(`${baseUrl}/api/verify/file`, {
        method: 'POST',
        body: verBadForm,
      });
      const verBad = (await verBadRes.json()) as {
        matched: boolean;
        avalanche: { changedHexCount: number } | null;
      };
      assert.equal(verBad.matched, false);
      assert.ok(verBad.avalanche && verBad.avalanche.changedHexCount > 50);
    } finally {
      server.close();
    }
  });
});
