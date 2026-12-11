import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditLogEntry,
  AuthorityRecord,
  Block,
  ChainValidationReport,
  EvidenceRecord,
  PublicAuthority,
  SystemConfig,
} from '../types.js';
import { generateAuthorityKeyPair } from '../crypto/ecdsa.js';
import { computeAvalanche, sha256Buffer } from '../crypto/utils.js';
import { mineBlock, remineWithoutPrivateKey, validateSystem } from '../crypto/blockchain.js';

export interface LedgerStoreOptions {
  dataDir?: string;
  initialDifficulty?: number;
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'berkas_bukti.bin');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned.length > 0 ? cleaned : 'berkas_bukti.bin';
}

export function toPublicAuthority(auth: AuthorityRecord): PublicAuthority {
  return {
    id: auth.id,
    code: auth.code,
    name: auth.name,
    role: auth.role,
    badgeColor: auth.badgeColor,
    publicKeyPem: auth.publicKeyPem,
    fingerprint: auth.fingerprint,
    createdAt: auth.createdAt,
  };
}

export class LedgerStore {
  public readonly dataDir: string;
  public readonly vaultDir: string;
  public readonly snapshotsDir: string;
  private readonly initialDifficulty: number;

  private readonly authoritiesPath: string;
  private readonly blockchainPath: string;
  private readonly blockchainSnapshotPath: string;
  private readonly evidencesPath: string;
  private readonly auditLogsPath: string;
  private readonly configPath: string;

  constructor(options: LedgerStoreOptions = {}) {
    this.dataDir = options.dataDir ?? path.resolve(process.cwd(), 'data');
    this.vaultDir = path.join(this.dataDir, 'vault');
    this.snapshotsDir = path.join(this.dataDir, 'snapshots');
    this.initialDifficulty = options.initialDifficulty ?? 4;

    this.authoritiesPath = path.join(this.dataDir, 'authorities.json');
    this.blockchainPath = path.join(this.dataDir, 'blockchain.json');
    this.blockchainSnapshotPath = path.join(this.dataDir, 'blockchain.snapshot.json');
    this.evidencesPath = path.join(this.dataDir, 'evidences.json');
    this.auditLogsPath = path.join(this.dataDir, 'audit_logs.json');
    this.configPath = path.join(this.dataDir, 'config.json');

    this.ensureInitialized();
  }

  private ensureDirs(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.vaultDir, { recursive: true });
    fs.mkdirSync(this.snapshotsDir, { recursive: true });
  }

  private readJson<T>(filePath: string, fallback: T): T {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  }

  private writeJson(filePath: string, value: unknown): void {
    fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
  }

  public ensureInitialized(): void {
    this.ensureDirs();
    if (
      fs.existsSync(this.authoritiesPath) &&
      fs.existsSync(this.blockchainPath) &&
      fs.existsSync(this.evidencesPath)
    ) {
      return;
    }
    this.seedInitialState();
  }

  public seedInitialState(): void {
    this.ensureDirs();
    for (const dir of [this.vaultDir, this.snapshotsDir]) {
      for (const entry of fs.readdirSync(dir)) {
        fs.unlinkSync(path.join(dir, entry));
      }
    }

    const nowBase = Date.now() - 1000 * 60 * 30;
    const mkIso = (offsetMs: number) => new Date(nowBase + offsetMs).toISOString();

    const authoritySpecs = [
      {
        id: 'PY-01',
        code: 'PY',
        name: 'Unit Penyidik Siber',
        role: 'First Responder & Akuisisi Bukti',
        badgeColor: '#3B57E8',
      },
      {
        id: 'AF-02',
        code: 'AF',
        name: 'Lab Forensik Digital',
        role: 'Analis Ekstraksi & Validasi Bitstream',
        badgeColor: '#CCF352',
      },
      {
        id: 'JP-03',
        code: 'JP',
        name: 'Jaksa Penuntut Umum',
        role: 'Pemegang Rantai Penuntutan',
        badgeColor: '#D97706',
      },
      {
        id: 'AU-04',
        code: 'AU',
        name: 'Auditor Independen',
        role: 'Verifikator Kriptografis & Sidang',
        badgeColor: '#15803D',
      },
    ];

    const authorities: AuthorityRecord[] = authoritySpecs.map((spec, idx) => {
      const keys = generateAuthorityKeyPair();
      return {
        ...spec,
        ...keys,
        createdAt: mkIso(idx * 5000),
      };
    });

    const authById = new Map(authorities.map((a) => [a.id, a]));
    const py01 = authById.get('PY-01')!;
    const af02 = authById.get('AF-02')!;

    const sampleFiles: Array<{
      code: string;
      caseNumber: string;
      title: string;
      category: string;
      fileName: string;
      mimeType: string;
      content: string;
      location: string;
      extractionNotes: string;
      acquiredBy: string;
      currentCustodian: string;
    }> = [
      {
        code: 'BB-2026-001',
        caseNumber: 'LP/B/041/II/2026/Dittipidsiber',
        title: 'Metadata Rekaman CCTV Gerbang A',
        category: 'Rekaman Video & Telemetri',
        fileName: 'rekaman_cctv_gerbang_a_meta.json',
        mimeType: 'application/json',
        content: JSON.stringify(
          {
            evidenceCode: 'BB-2026-001',
            device: 'NVR-HIK-04A Gerbang Timur',
            codec: 'H.265/HEVC',
            captureWindowWIB: '2026-02-14 01:12:00 - 01:44:30',
            frameCount: 58500,
            writeBlockerSerial: 'WB-USB3-99412',
            operator: 'PY-01',
          },
          null,
          2,
        ),
        location: 'Ruang Server Gerbang A, Lantai 1',
        extractionNotes: 'Diekspor read-only melalui hardware write-blocker WB-USB3-99412.',
        acquiredBy: 'PY-01',
        currentCustodian: 'AF-02',
      },
      {
        code: 'BB-2026-002',
        caseNumber: 'LP/B/041/II/2026/Dittipidsiber',
        title: 'Log Autentikasi Server SSH Utama',
        category: 'Log Sistem & Jaringan',
        fileName: 'access_log_server_auth.log',
        mimeType: 'text/plain',
        content: [
          '2026-02-14T01:10:02Z srv-auth-01 sshd[4412]: Connection closed by 10.24.8.12 port 51204 [preauth]',
          '2026-02-14T01:11:19Z srv-auth-01 sshd[4428]: IP=192.168.10.44 AUTH_FAIL user=root method=publickey',
          '2026-02-14T01:11:24Z srv-auth-01 sshd[4429]: IP=192.168.10.44 AUTH_FAIL user=admin method=password',
          '2026-02-14T01:14:51Z srv-auth-01 sudo: pam_unix(sudo:session): session opened for user forensik by (uid=1002)',
        ].join('\n'),
        location: 'Rak Rack-04 Cluster Auth DMZ',
        extractionNotes: 'Salinan log /var/log/auth.log diambil pada kondisi immutable bit aktif.',
        acquiredBy: 'PY-01',
        currentCustodian: 'PY-01',
      },
      {
        code: 'BB-2026-003',
        caseNumber: 'LP/B/042/II/2026/Dittipidsiber',
        title: 'Header Email Phishing Korporat',
        category: 'Jejak Komunikasi Elektronik',
        fileName: 'email_header_phishing_trace.eml',
        mimeType: 'message/rfc822',
        content: [
          'Return-Path: <alert@verifikasi-portal-keamanan.invalid>',
          'Received: from mail-relay-07.example.net (198.51.100.77) by mx.internal.local',
          'DKIM-Signature: v=1; a=rsa-sha256; d=verifikasi-portal-keamanan.invalid; s=sel1;',
          'Authentication-Results: mx.internal.local; spf=fail smtp.mailfrom=verifikasi-portal-keamanan.invalid',
          'Subject: Mendesak: Verifikasi Kredensial Akses VPN',
        ].join('\n'),
        location: 'Gateway Email Korporat Karantina #7',
        extractionNotes: 'Diekspor utuh dalam format RFC-5322 beserta header Authentication-Results.',
        acquiredBy: 'PY-01',
        currentCustodian: 'JP-03',
      },
    ];

    const config: SystemConfig = { difficulty: this.initialDifficulty };
    const blocks: Block[] = [];

    const genesis = mineBlock({
      index: 0,
      eventType: 'GENESIS',
      evidenceCode: 'SYSTEM',
      payload: {
        summary: 'Inisialisasi Buku Besar BuktiRantai & Registrasi Kunci ECDSA P-256',
        location: 'Node Pusat Forensik Digital',
        notes: `4 Otoritas terotorisasi (PY-01, AF-02, JP-03, AU-04), PoW difficulty=${config.difficulty}`,
      },
      signer: py01,
      previousHash: '0'.repeat(64),
      difficulty: config.difficulty,
      timestamp: mkIso(30_000),
    });
    blocks.push(genesis);

    const evidences: EvidenceRecord[] = [];
    let offsetMs = 120_000;

    for (const item of sampleFiles) {
      const buf = Buffer.from(item.content, 'utf8');
      const sha256 = sha256Buffer(buf);
      fs.writeFileSync(path.join(this.vaultDir, item.fileName), buf);
      fs.writeFileSync(path.join(this.snapshotsDir, item.fileName), buf);

      const acquireBlockIndex = blocks.length;
      const acquireBlock = mineBlock({
        index: acquireBlockIndex,
        eventType: 'ACQUIRE',
        evidenceCode: item.code,
        payload: {
          summary: `Akuisisi barang bukti ${item.fileName}`,
          caseNumber: item.caseNumber,
          fileName: item.fileName,
          fileSha256: sha256,
          fileSize: buf.length,
          toAuthority: item.acquiredBy,
          location: item.location,
          notes: item.extractionNotes,
        },
        signer: py01,
        previousHash: blocks[blocks.length - 1].hash,
        difficulty: config.difficulty,
        timestamp: mkIso(offsetMs),
      });
      blocks.push(acquireBlock);
      offsetMs += 90_000;

      if (item.currentCustodian !== item.acquiredBy) {
        const signer = item.acquiredBy === 'AF-02' ? af02 : py01;
        const transferBlock = mineBlock({
          index: blocks.length,
          eventType: 'TRANSFER',
          evidenceCode: item.code,
          payload: {
            summary: `Serah-terima hak simpan ${item.code} dari ${item.acquiredBy} ke ${item.currentCustodian}`,
            caseNumber: item.caseNumber,
            fileName: item.fileName,
            fileSha256: sha256,
            fromAuthority: item.acquiredBy,
            toAuthority: item.currentCustodian,
            location: `Brankas Node ${item.currentCustodian}`,
            notes: 'Verifikasi hash SHA-256 lulus saat serah-terima antar otoritas.',
          },
          signer,
          previousHash: blocks[blocks.length - 1].hash,
          difficulty: config.difficulty,
          timestamp: mkIso(offsetMs),
        });
        blocks.push(transferBlock);
        offsetMs += 90_000;
      }

      evidences.push({
        code: item.code,
        caseNumber: item.caseNumber,
        title: item.title,
        category: item.category,
        fileName: item.fileName,
        mimeType: item.mimeType,
        fileSize: buf.length,
        sha256,
        location: item.location,
        extractionNotes: item.extractionNotes,
        acquiredBy: item.acquiredBy,
        currentCustodian: item.currentCustodian,
        acquiredAt: acquireBlock.timestamp,
        blockIndex: acquireBlockIndex,
      });
    }

    const auditLogs: AuditLogEntry[] = [
      {
        id: 'LOG-0001',
        timestamp: mkIso(offsetMs + 10_000),
        severity: 'SUCCESS',
        action: 'SYSTEM_SEEDED',
        actorId: 'PY-01',
        target: 'SYSTEM',
        detail: `Buku besar diinisialisasi dengan ${blocks.length} blok PoW (difficulty ${config.difficulty}) dan ${evidences.length} barang bukti.`,
      },
    ];

    this.writeJson(this.authoritiesPath, authorities);
    this.writeJson(this.configPath, config);
    this.writeJson(this.evidencesPath, evidences);
    this.writeJson(this.blockchainPath, blocks);
    this.writeJson(this.blockchainSnapshotPath, blocks);
    this.writeJson(this.auditLogsPath, auditLogs);
  }

  public getAuthorities(): AuthorityRecord[] {
    return this.readJson<AuthorityRecord[]>(this.authoritiesPath, []);
  }

  public getPublicAuthorities(): PublicAuthority[] {
    return this.getAuthorities().map(toPublicAuthority);
  }

  public getBlocks(): Block[] {
    return this.readJson<Block[]>(this.blockchainPath, []);
  }

  public getEvidences(): EvidenceRecord[] {
    return this.readJson<EvidenceRecord[]>(this.evidencesPath, []);
  }

  public getConfig(): SystemConfig {
    return this.readJson<SystemConfig>(this.configPath, { difficulty: this.initialDifficulty });
  }

  public getAuditLogs(): AuditLogEntry[] {
    return this.readJson<AuditLogEntry[]>(this.auditLogsPath, []);
  }

  private appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const logs = this.getAuditLogs();
    const created: AuditLogEntry = {
      id: `LOG-${String(logs.length + 1).padStart(4, '0')}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    logs.unshift(created);
    this.writeJson(this.auditLogsPath, logs.slice(0, 100));
    return created;
  }

  public validate(): ChainValidationReport {
    return validateSystem(
      this.getBlocks(),
      this.getAuthorities(),
      this.getEvidences(),
      this.vaultDir,
    );
  }

  public acquireEvidence(params: {
    title: string;
    caseNumber: string;
    category: string;
    location: string;
    extractionNotes: string;
    signerId: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    customCode?: string;
  }): { evidence: EvidenceRecord; block: Block; validation: ChainValidationReport } {
    const authorities = this.getAuthorities();
    const signer = authorities.find((a) => a.id === params.signerId);
    if (!signer) {
      throw new Error(`Otoritas ${params.signerId} tidak ditemukan`);
    }

    const report = this.validate();
    if (!report.systemHealthy) {
      throw new Error(
        'Sistem sedang mendeteksi anomali integritas. Pulihkan berkas atau ledger sebelum menambah blok baru.',
      );
    }

    const evidences = this.getEvidences();
    const blocks = this.getBlocks();
    const config = this.getConfig();

    const nextNum = evidences.length + 1;
    const code =
      params.customCode?.trim() || `BB-2026-${String(nextNum).padStart(3, '0')}`;
    if (evidences.some((e) => e.code === code)) {
      throw new Error(`Kode barang bukti ${code} sudah terdaftar pada rantai`);
    }

    const safeFileName = `${code.toLowerCase()}_${sanitizeFileName(params.fileName)}`;
    const sha256 = sha256Buffer(params.buffer);

    fs.writeFileSync(path.join(this.vaultDir, safeFileName), params.buffer);
    fs.writeFileSync(path.join(this.snapshotsDir, safeFileName), params.buffer);

    const newBlock = mineBlock({
      index: blocks.length,
      eventType: 'ACQUIRE',
      evidenceCode: code,
      payload: {
        summary: `Akuisisi barang bukti ${safeFileName}`,
        caseNumber: params.caseNumber,
        fileName: safeFileName,
        fileSha256: sha256,
        fileSize: params.buffer.length,
        toAuthority: signer.id,
        location: params.location,
        notes: params.extractionNotes,
      },
      signer,
      previousHash: blocks[blocks.length - 1].hash,
      difficulty: config.difficulty,
    });

    const newEvidence: EvidenceRecord = {
      code,
      caseNumber: params.caseNumber,
      title: params.title,
      category: params.category,
      fileName: safeFileName,
      mimeType: params.mimeType || 'application/octet-stream',
      fileSize: params.buffer.length,
      sha256,
      location: params.location,
      extractionNotes: params.extractionNotes,
      acquiredBy: signer.id,
      currentCustodian: signer.id,
      acquiredAt: newBlock.timestamp,
      blockIndex: newBlock.index,
    };

    evidences.push(newEvidence);
    blocks.push(newBlock);

    this.writeJson(this.evidencesPath, evidences);
    this.writeJson(this.blockchainPath, blocks);
    this.writeJson(this.blockchainSnapshotPath, blocks);

    this.appendAuditLog({
      severity: 'SUCCESS',
      action: 'EVIDENCE_ACQUIRED',
      actorId: signer.id,
      target: code,
      detail: `Akuisisi ${safeFileName} (${sha256.slice(0, 12)}...) disegel pada Blok #${newBlock.index} (nonce ${newBlock.nonce}, ${newBlock.miningDurationMs} ms).`,
    });

    return {
      evidence: newEvidence,
      block: newBlock,
      validation: this.validate(),
    };
  }

  public transferCustody(params: {
    evidenceCode: string;
    toAuthorityId: string;
    signerId: string;
    location: string;
    notes: string;
  }): { evidence: EvidenceRecord; block: Block; validation: ChainValidationReport } {
    const authorities = this.getAuthorities();
    const signer = authorities.find((a) => a.id === params.signerId);
    const receiver = authorities.find((a) => a.id === params.toAuthorityId);
    if (!signer || !receiver) {
      throw new Error('Otoritas pengirim atau penerima tidak valid');
    }

    const report = this.validate();
    if (!report.systemHealthy) {
      throw new Error(
        'Serah-terima ditolak karena integritas rantai atau berkas fisik sedang bermasalah.',
      );
    }

    const evidences = this.getEvidences();
    const evidence = evidences.find((e) => e.code === params.evidenceCode);
    if (!evidence) {
      throw new Error(`Barang bukti ${params.evidenceCode} tidak ditemukan`);
    }
    if (evidence.currentCustodian === receiver.id) {
      throw new Error(`Barang bukti sudah berada dalam penguasaan ${receiver.id}`);
    }

    const blocks = this.getBlocks();
    const config = this.getConfig();
    const previousCustodian = evidence.currentCustodian;

    const newBlock = mineBlock({
      index: blocks.length,
      eventType: 'TRANSFER',
      evidenceCode: evidence.code,
      payload: {
        summary: `Serah-terima hak simpan ${evidence.code} dari ${previousCustodian} ke ${receiver.id}`,
        caseNumber: evidence.caseNumber,
        fileName: evidence.fileName,
        fileSha256: evidence.sha256,
        fromAuthority: previousCustodian,
        toAuthority: receiver.id,
        location: params.location,
        notes: params.notes,
      },
      signer,
      previousHash: blocks[blocks.length - 1].hash,
      difficulty: config.difficulty,
    });

    evidence.currentCustodian = receiver.id;
    blocks.push(newBlock);

    this.writeJson(this.evidencesPath, evidences);
    this.writeJson(this.blockchainPath, blocks);
    this.writeJson(this.blockchainSnapshotPath, blocks);

    this.appendAuditLog({
      severity: 'INFO',
      action: 'CUSTODY_TRANSFERRED',
      actorId: signer.id,
      target: evidence.code,
      detail: `Hak simpan berpindah ${previousCustodian} -> ${receiver.id} pada Blok #${newBlock.index} (nonce ${newBlock.nonce}).`,
    });

    return {
      evidence,
      block: newBlock,
      validation: this.validate(),
    };
  }

  public getEvidenceDetail(code: string) {
    const evidences = this.getEvidences();
    const evidence = evidences.find((e) => e.code === code);
    if (!evidence) {
      return null;
    }

    const validation = this.validate();
    const blocks = this.getBlocks().filter((b) => b.evidenceCode === code);
    const blockValMap = new Map(validation.blockValidations.map((bv) => [bv.index, bv]));
    const timeline = blocks.map((b) => ({
      block: b,
      validation: blockValMap.get(b.index) ?? null,
    }));

    const diskPath = path.join(this.vaultDir, evidence.fileName);
    let previewText = '';
    if (fs.existsSync(diskPath)) {
      const buf = fs.readFileSync(diskPath);
      const isLikelyText =
        evidence.mimeType.startsWith('text/') ||
        evidence.mimeType.includes('json') ||
        evidence.mimeType.includes('rfc822') ||
        /\.(log|txt|json|csv|eml|md)$/i.test(evidence.fileName);
      previewText = isLikelyText
        ? buf.toString('utf8').slice(0, 4000)
        : `[Berkas Biner ${buf.length} byte · Hex Awal: ${buf.subarray(0, 48).toString('hex')}]`;
    }

    const fileReport = validation.fileReports.find((f) => f.code === code) ?? null;

    return {
      evidence,
      fileReport,
      timeline,
      previewText,
      authorities: this.getPublicAuthorities(),
    };
  }

  public tamperOffChainFile(code: string, customContent?: string) {
    const evidence = this.getEvidences().find((e) => e.code === code);
    if (!evidence) {
      throw new Error(`Barang bukti ${code} tidak ditemukan`);
    }

    const diskPath = path.join(this.vaultDir, evidence.fileName);
    if (!fs.existsSync(diskPath)) {
      throw new Error(`Berkas fisik ${evidence.fileName} tidak ditemukan`);
    }

    const currentBuf = fs.readFileSync(diskPath);
    let nextBuf: Buffer;
    let description = '';

    if (typeof customContent === 'string' && customContent.length > 0) {
      nextBuf = Buffer.from(customContent, 'utf8');
      description = 'Isi berkas diubah secara manual di penyimpanan lokal (off-chain).';
    } else {
      const asText = currentBuf.toString('utf8');
      if (asText.includes('192.168.10.44')) {
        nextBuf = Buffer.from(asText.replace('192.168.10.44', '192.168.10.45'), 'utf8');
        description = 'Manipulasi 1 byte: IP=192.168.10.44 diubah menjadi IP=192.168.10.45.';
      } else {
        // Flip the lowest bit of the last byte so exactly 1 byte changes deterministically.
        nextBuf = Buffer.from(currentBuf);
        const lastIdx = nextBuf.length - 1;
        nextBuf[lastIdx] = nextBuf[lastIdx] ^ 0x01;
        description = `Manipulasi 1 byte pada offset ${lastIdx} berkas ${evidence.fileName}.`;
      }
    }

    fs.writeFileSync(diskPath, nextBuf);
    const validation = this.validate();

    this.appendAuditLog({
      severity: 'CRITICAL',
      action: 'OFFCHAIN_TAMPER_DETECTED',
      actorId: 'SIMULASI',
      target: code,
      detail: description,
    });

    return {
      description,
      validation,
    };
  }

  public restoreOffChainFile(code: string) {
    const evidence = this.getEvidences().find((e) => e.code === code);
    if (!evidence) {
      throw new Error(`Barang bukti ${code} tidak ditemukan`);
    }
    const snapPath = path.join(this.snapshotsDir, evidence.fileName);
    const diskPath = path.join(this.vaultDir, evidence.fileName);
    if (!fs.existsSync(snapPath)) {
      throw new Error(`Snapshot sah untuk ${evidence.fileName} tidak tersedia`);
    }
    fs.copyFileSync(snapPath, diskPath);

    this.appendAuditLog({
      severity: 'SUCCESS',
      action: 'OFFCHAIN_FILE_RESTORED',
      actorId: 'PY-01',
      target: code,
      detail: `Berkas ${evidence.fileName} dipulihkan dari snapshot terverifikasi.`,
    });

    return {
      validation: this.validate(),
    };
  }

  public tamperOnChainBlock(params: {
    blockIndex: number;
    tamperedSummary?: string;
    tamperedNotes?: string;
  }) {
    const blocks = this.getBlocks();
    const target = blocks.find((b) => b.index === params.blockIndex);
    if (!target) {
      throw new Error(`Blok #${params.blockIndex} tidak ditemukan`);
    }

    target.payload.summary =
      params.tamperedSummary?.trim() || `${target.payload.summary} [DIUBAH ILEGAL]`;
    target.payload.notes =
      params.tamperedNotes?.trim() || 'Catatan forensik dimodifikasi langsung pada database ledger.';
    target.payload.tamperedNote = `Manipulasi pada ${new Date().toISOString()}`;

    this.writeJson(this.blockchainPath, blocks);
    const validation = this.validate();

    this.appendAuditLog({
      severity: 'CRITICAL',
      action: 'ONCHAIN_TAMPER_DETECTED',
      actorId: 'SIMULASI',
      target: `Blok #${params.blockIndex}`,
      detail: `Payload Blok #${params.blockIndex} diubah langsung di buku besar; memicu kegagalan hash, ECDSA, dan efek domino.`,
    });

    return { validation };
  }

  public simulateAttackerRemine(startIndex: number) {
    const blocks = this.getBlocks();
    const remined = remineWithoutPrivateKey(blocks, startIndex);
    this.writeJson(this.blockchainPath, remined);
    const validation = this.validate();

    this.appendAuditLog({
      severity: 'WARNING',
      action: 'ATTACKER_REMINE_TESTED',
      actorId: 'SIMULASI',
      target: `Blok #${startIndex}..#${remined.length - 1}`,
      detail:
        'Penyerang menghitung ulang Proof of Work tanpa kunci privat. Hash & PoW lolos, namun verifikasi ECDSA P-256 tetap MENGGAGALKAN blok.',
    });

    return { validation };
  }

  public restoreLedgerSnapshot() {
    if (!fs.existsSync(this.blockchainSnapshotPath)) {
      throw new Error('Snapshot ledger tidak ditemukan');
    }
    fs.copyFileSync(this.blockchainSnapshotPath, this.blockchainPath);

    this.appendAuditLog({
      severity: 'SUCCESS',
      action: 'LEDGER_SNAPSHOT_RESTORED',
      actorId: 'AU-04',
      target: 'BLOCKCHAIN',
      detail: 'Buku besar dipulihkan ke kondisi sah terakhir dari snapshot terverifikasi.',
    });

    return { validation: this.validate() };
  }

  public verifyIndependent(params: {
    sha256?: string;
    buffer?: Buffer;
    compareCode?: string;
  }) {
    const computedHash = params.buffer
      ? sha256Buffer(params.buffer)
      : (params.sha256 ?? '').trim().toLowerCase();

    if (!/^[a-f0-9]{64}$/.test(computedHash)) {
      throw new Error('Masukkan hash SHA-256 valid (64 karakter heksadesimal) atau unggah berkas.');
    }

    const evidences = this.getEvidences();
    const blocks = this.getBlocks();
    const validation = this.validate();
    const matched = evidences.find((e) => e.sha256.toLowerCase() === computedHash) ?? null;

    if (matched) {
      const evBlocks = blocks.filter((b) => b.evidenceCode === matched.code);
      const blockValMap = new Map(validation.blockValidations.map((bv) => [bv.index, bv]));
      return {
        matched: true,
        computedHash,
        evidence: matched,
        chainHealthyForEvidence: evBlocks.every((b) => blockValMap.get(b.index)?.overallValid),
        timeline: evBlocks.map((b) => ({
          block: b,
          validation: blockValMap.get(b.index) ?? null,
        })),
        avalanche: null,
      };
    }

    const compareTarget = params.compareCode
      ? evidences.find((e) => e.code === params.compareCode) ?? null
      : null;

    return {
      matched: false,
      computedHash,
      evidence: compareTarget,
      chainHealthyForEvidence: false,
      timeline: [],
      avalanche: compareTarget ? computeAvalanche(compareTarget.sha256, computedHash) : null,
    };
  }

  public setDifficulty(difficulty: number) {
    if (!Number.isInteger(difficulty) || difficulty < 2 || difficulty > 5) {
      throw new Error('Tingkat difficulty PoW harus bilangan bulat antara 2 sampai 5.');
    }
    const nextConfig: SystemConfig = { difficulty };
    this.writeJson(this.configPath, nextConfig);

    this.appendAuditLog({
      severity: 'INFO',
      action: 'POW_DIFFICULTY_UPDATED',
      actorId: 'AU-04',
      target: `Difficulty ${difficulty}`,
      detail: `Target prefix Proof of Work diatur ke "${'0'.repeat(difficulty)}" untuk blok berikutnya.`,
    });

    return nextConfig;
  }

  public runPowBenchmark() {
    const py01 = this.getAuthorities()[0];
    const results: Array<{
      difficulty: number;
      prefix: string;
      nonce: number;
      durationMs: number;
      hash: string;
    }> = [];

    for (let diff = 1; diff <= 4; diff += 1) {
      const blk = mineBlock({
        index: 900 + diff,
        eventType: 'ACQUIRE',
        evidenceCode: 'BENCHMARK',
        payload: { summary: `Uji benchmark PoW difficulty ${diff}` },
        signer: py01,
        previousHash: '0'.repeat(64),
        difficulty: diff,
      });
      results.push({
        difficulty: diff,
        prefix: '0'.repeat(diff),
        nonce: blk.nonce,
        durationMs: blk.miningDurationMs,
        hash: blk.hash,
      });
    }

    return results;
  }
}
