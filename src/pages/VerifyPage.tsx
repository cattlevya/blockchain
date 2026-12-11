import React, { useState } from 'react';
import { CheckCircle2, FileCheck2, FileUp, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime, sha256File } from '../lib/webCrypto';
import type { EvidenceRecord, VerifyResponse } from '../types';
import { AvalancheMatrix } from '../components/AvalancheMatrix';

interface VerifyPageProps {
  evidences: EvidenceRecord[];
}

export const VerifyPage: React.FC<VerifyPageProps> = ({ evidences }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [hashInput, setHashInput] = useState('');
  const [compareCode, setCompareCode] = useState(evidences[0]?.code ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFilePicked(file: File | null) {
    setSelectedFile(file);
    setErrorMsg(null);
    if (file) {
      const digest = await sha256File(file);
      setHashInput(digest);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const fd = new FormData();
      if (selectedFile) {
        fd.append('file', selectedFile);
      } else {
        fd.append('sha256', hashInput.trim());
      }
      if (compareCode) {
        fd.append('compareCode', compareCode);
      }
      const res = await api.verifyFile(fd);
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memverifikasi hash');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <form onSubmit={handleVerify} className="xl:col-span-5 bento-card p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <FileCheck2 className="w-5 h-5 text-accent-text" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-ink">
            Pemeriksaan Keaslian untuk Auditor & Sidang
          </h2>
        </div>
        <p className="text-xs text-muted">
          Unggah berkas barang bukti yang diterima atau tempelkan hash SHA-256 untuk mencocokkannya terhadap seluruh riwayat Chain of Custody di buku besar.
        </p>

        <label
          htmlFor="verify-file-input"
          className="rounded-xl border-2 border-dashed border-subtle bg-elevated/60 hover:border-cobalt p-4 flex items-center gap-3 cursor-pointer"
        >
          <div className="w-10 h-10 rounded-lg bg-cobalt text-white flex items-center justify-center shrink-0">
            <FileUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-ink truncate">
              {selectedFile ? selectedFile.name : 'Pilih berkas barang bukti untuk di-hash'}
            </div>
            <div className="text-[11px] text-muted">SHA-256 otomatis dihitung di perangkat</div>
          </div>
          <input
            id="verify-file-input"
            type="file"
            className="sr-only"
            onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-ink" htmlFor="verify-sha-input">
            Atau tempel hash SHA-256 (64 karakter hex)
          </label>
          <input
            id="verify-sha-input"
            type="text"
            value={hashInput}
            onChange={(e) => {
              setSelectedFile(null);
              setHashInput(e.target.value);
            }}
            placeholder="Contoh: e3b0c44298fc1c14..."
            className="h-11 rounded-lg px-3.5 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-ink" htmlFor="verify-compare-select">
            Bandingkan selisih Avalanche jika tidak cocok (opsional)
          </label>
          <select
            id="verify-compare-select"
            value={compareCode}
            onChange={(e) => setCompareCode(e.target.value)}
            className="h-11 rounded-lg px-3 text-xs"
          >
            <option value="">Tanpa pembanding spesifik</option>
            {evidences.map((ev) => (
              <option key={ev.code} value={ev.code}>
                Bandingkan dengan {ev.code} ({ev.fileName})
              </option>
            ))}
          </select>
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-danger-bg border border-danger px-4 py-2.5 text-xs text-danger font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy || (!selectedFile && !hashInput.trim())}
            className="rounded-lg bg-cobalt text-white px-5 py-2.5 text-sm font-bold hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Memeriksa Ledger...' : 'Verifikasi Terhadap Blockchain'}
          </button>
          {evidences[0] && (
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                setHashInput(evidences[0].sha256);
              }}
              className="rounded-lg bg-elevated border border-subtle px-4 py-2.5 text-xs font-bold text-ink hover:border-cobalt"
            >
              Isi Hash Sah {evidences[0].code}
            </button>
          )}
        </div>
      </form>

      <div className="xl:col-span-7 bento-card p-6 flex flex-col gap-4">
        {!result ? (
          <div className="py-12 text-center space-y-2">
            <div className="font-mono text-xs text-muted">Hasil verifikasi independen</div>
            <h2 className="text-base font-bold text-ink">
              Belum ada berkas atau hash yang diperiksa
            </h2>
            <p className="text-xs text-muted max-w-md mx-auto">
              Sistem mencocokkan sidik jari SHA-256 masukan dengan seluruh catatan akuisisi pada rantai Proof of Work.
            </p>
          </div>
        ) : result.matched && result.evidence ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-lg bg-elevated border border-subtle p-5 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-lime-text shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-base font-extrabold text-lime-text">
                  Berkas otentik: cocok dengan {result.evidence.code}
                </h2>
                <p className="text-xs text-ink mt-1">
                  {result.evidence.title} ({result.evidence.fileName}) · Pemegang sah saat ini:{' '}
                  <span className="font-mono font-bold">{result.evidence.currentCustodian}</span>
                </p>
                <div className="font-mono text-[11px] text-muted mt-1.5 break-all">
                  SHA-256 terverifikasi: {result.computedHash}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-ink">
                Riwayat Chain of Custody terverifikasi ({result.timeline.length} blok)
              </h3>
              {result.timeline.map(({ block }) => (
                <div key={block.index} className="bento-subcard p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between font-mono font-bold">
                    <span className="text-accent-text">
                      Blok #{block.index} · {block.eventType}
                    </span>
                    <span className="text-muted">{formatDateTime(block.timestamp)}</span>
                  </div>
                  <div className="text-ink font-semibold">{block.payload.summary}</div>
                  <div className="font-mono text-[11px] text-muted">
                    Penanda tangan ECDSA: {block.signerId} · Nonce: {block.nonce}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-lg bg-danger-bg border border-danger p-5 flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-danger shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-base font-extrabold text-danger">
                  Tidak cocok: hash tidak terdaftar atau berkas telah berubah
                </h2>
                <p className="text-xs text-ink mt-1">
                  Hash yang dihitung tidak ditemukan pada catatan akuisisi sah mana pun di buku besar BuktiRantai.
                </p>
                <div className="font-mono text-[11px] text-danger mt-1.5 break-all">
                  SHA-256 masukan: {result.computedHash}
                </div>
              </div>
            </div>

            {result.avalanche && <AvalancheMatrix diff={result.avalanche} />}
          </div>
        )}
      </div>
    </div>
  );
};
