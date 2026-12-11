import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { LedgerStore, type LedgerStoreOptions } from './store/ledgerStore.js';

export function createApp(options: LedgerStoreOptions = {}) {
  const store = new LedgerStore(options);
  const app = express();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024 },
  });

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'BuktiRantai Blockchain API' });
  });

  app.get('/api/overview', (_req, res) => {
    const validation = store.validate();
    res.json({
      validation,
      evidences: store.getEvidences(),
      blocks: store.getBlocks(),
      authorities: store.getPublicAuthorities(),
      config: store.getConfig(),
      auditLogs: store.getAuditLogs().slice(0, 25),
    });
  });

  app.get('/api/evidence/:code', (req, res) => {
    const detail = store.getEvidenceDetail(req.params.code);
    if (!detail) {
      res.status(404).json({ error: `Barang bukti ${req.params.code} tidak ditemukan` });
      return;
    }
    res.json(detail);
  });

  app.post('/api/evidence', upload.single('file'), (req, res) => {
    try {
      const body = req.body as Record<string, string | undefined>;
      const title = body.title?.trim() || 'Barang Bukti Digital';
      const caseNumber = body.caseNumber?.trim() || 'LP/B/099/II/2026/Dittipidsiber';
      const category = body.category?.trim() || 'Log Sistem & Jaringan';
      const location = body.location?.trim() || 'Laboratorium Forensik Digital';
      const extractionNotes =
        body.extractionNotes?.trim() || 'Diekstraksi read-only dengan verifikasi hash SHA-256.';
      const signerId = body.signerId?.trim() || 'PY-01';
      const customCode = body.code?.trim();

      let fileBuffer: Buffer;
      let fileName: string;
      let mimeType: string;

      if (req.file) {
        fileBuffer = req.file.buffer;
        fileName = req.file.originalname;
        mimeType = req.file.mimetype;
      } else if (body.sampleText && body.sampleText.trim().length > 0) {
        fileBuffer = Buffer.from(body.sampleText, 'utf8');
        fileName = body.sampleFileName?.trim() || 'ekstraksi_bukti_forensik.log';
        mimeType = 'text/plain';
      } else {
        res.status(400).json({ error: 'Unggah berkas atau sediakan isi teks sampel.' });
        return;
      }

      const result = store.acquireEvidence({
        title,
        caseNumber,
        category,
        location,
        extractionNotes,
        signerId,
        fileName,
        mimeType,
        buffer: fileBuffer,
        customCode,
      });

      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengakuisisi bukti' });
    }
  });

  app.post('/api/evidence/:code/transfer', (req, res) => {
    try {
      const { toAuthorityId, signerId, location, notes } = req.body as {
        toAuthorityId?: string;
        signerId?: string;
        location?: string;
        notes?: string;
      };
      if (!toAuthorityId || !signerId) {
        res.status(400).json({ error: 'Otoritas penerima dan penanda tangan wajib diisi.' });
        return;
      }
      const result = store.transferCustody({
        evidenceCode: req.params.code,
        toAuthorityId,
        signerId,
        location: location?.trim() || `Brankas Node ${toAuthorityId}`,
        notes: notes?.trim() || 'Serah-terima fisik dan verifikasi hash SHA-256 lulus.',
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memindahkan penguasaan' });
    }
  });

  app.post('/api/verify/file', upload.single('file'), (req, res) => {
    try {
      const body = req.body as Record<string, string | undefined>;
      const result = store.verifyIndependent({
        buffer: req.file?.buffer,
        sha256: body.sha256,
        compareCode: body.compareCode,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memverifikasi berkas' });
    }
  });

  app.post('/api/tamper/file', (req, res) => {
    try {
      const { code, customContent } = req.body as { code?: string; customContent?: string };
      if (!code) {
        res.status(400).json({ error: 'Kode barang bukti wajib diisi.' });
        return;
      }
      const result = store.tamperOffChainFile(code, customContent);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mensimulasikan manipulasi' });
    }
  });

  app.post('/api/tamper/file/restore', (req, res) => {
    try {
      const { code } = req.body as { code?: string };
      if (!code) {
        res.status(400).json({ error: 'Kode barang bukti wajib diisi.' });
        return;
      }
      res.json(store.restoreOffChainFile(code));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memulihkan berkas' });
    }
  });

  app.post('/api/tamper/block', (req, res) => {
    try {
      const { blockIndex, tamperedSummary, tamperedNotes } = req.body as {
        blockIndex?: number;
        tamperedSummary?: string;
        tamperedNotes?: string;
      };
      if (typeof blockIndex !== 'number') {
        res.status(400).json({ error: 'Indeks blok wajib berupa angka.' });
        return;
      }
      res.json(
        store.tamperOnChainBlock({
          blockIndex,
          tamperedSummary,
          tamperedNotes,
        }),
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memodifikasi blok' });
    }
  });

  app.post('/api/tamper/block/remine', (req, res) => {
    try {
      const { startIndex } = req.body as { startIndex?: number };
      res.json(store.simulateAttackerRemine(typeof startIndex === 'number' ? startIndex : 1));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menjalankan re-mining' });
    }
  });

  app.post('/api/tamper/block/restore', (_req, res) => {
    try {
      res.json(store.restoreLedgerSnapshot());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memulihkan ledger' });
    }
  });

  app.post('/api/config/difficulty', (req, res) => {
    try {
      const { difficulty } = req.body as { difficulty?: number };
      res.json(store.setDifficulty(Number(difficulty)));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Difficulty tidak valid' });
    }
  });

  app.post('/api/benchmark/pow', (_req, res) => {
    res.json({ results: store.runPowBenchmark() });
  });

  app.post('/api/system/reset', (_req, res) => {
    store.seedInitialState();
    res.json({
      validation: store.validate(),
      evidences: store.getEvidences(),
      blocks: store.getBlocks(),
      authorities: store.getPublicAuthorities(),
      config: store.getConfig(),
      auditLogs: store.getAuditLogs().slice(0, 25),
    });
  });

  // Serve built frontend bundle when running production server (`npm start`).
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, store };
}
