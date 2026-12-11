import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Cpu, FileWarning, RotateCcw, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import type { SystemOverview } from '../types';
import { AvalancheMatrix } from '../components/AvalancheMatrix';

interface TamperLabPageProps {
  overview: SystemOverview;
  onRefresh: () => Promise<void>;
}

type LabMode = 'OFFCHAIN' | 'ONCHAIN';

export const TamperLabPage: React.FC<TamperLabPageProps> = ({ overview, onRefresh }) => {
  const [mode, setMode] = useState<LabMode>('OFFCHAIN');
  const [targetEvidenceCode, setTargetEvidenceCode] = useState(
    overview.evidences.find((e) => e.code === 'BB-2026-002')?.code ??
      overview.evidences[0]?.code ??
      '',
  );
  const [customContent, setCustomContent] = useState('');
  const [targetBlockIndex, setTargetBlockIndex] = useState(3);
  const [tamperedSummary, setTamperedSummary] = useState(
    'Ringkasan log autentikasi diubah secara ilegal pada file ledger lokal',
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fileReport = overview.validation.fileReports.find((f) => f.code === targetEvidenceCode);
  const brokenBlocks = overview.validation.blockValidations.filter((v) => !v.overallValid);

  async function runAction(fn: () => Promise<unknown>, okMsg: string) {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      await onRefresh();
      setFeedback(okMsg);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Operasi simulasi gagal');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Top Mode Switcher */}
      <div className="bento-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-ink">
            Skenario Uji Serangan & Validasi Pemulihan
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Uji bagaimana sistem mendeteksi perubahan 1 byte berkas off-chain dan modifikasi ledger on-chain.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-lg bg-elevated border border-subtle p-1 gap-1">
          <button
            type="button"
            onClick={() => setMode('OFFCHAIN')}
            className={`rounded-md px-4 py-2 text-xs font-bold transition-colors ${
              mode === 'OFFCHAIN' ? 'bg-lime text-lime-ink' : 'text-muted hover:text-ink'
            }`}
          >
            1. Manipulasi File 1-Byte (Off-Chain)
          </button>
          <button
            type="button"
            onClick={() => setMode('ONCHAIN')}
            className={`rounded-md px-4 py-2 text-xs font-bold transition-colors ${
              mode === 'ONCHAIN' ? 'bg-lime text-lime-ink' : 'text-muted hover:text-ink'
            }`}
          >
            2. Manipulasi Blok & Cascade (On-Chain)
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bento-subcard px-4 py-3 text-xs font-semibold text-ink border-cobalt">
          {feedback}
        </div>
      )}

      {mode === 'OFFCHAIN' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Controls */}
          <div className="xl:col-span-5 bento-card p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-danger font-bold text-sm">
              <FileWarning className="w-4 h-4" aria-hidden="true" />
              <span>Simulasi Ubah 1 Byte Berkas Fisik</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink" htmlFor="tamper-ev-select">
                Pilih Barang Bukti Target
              </label>
              <select
                id="tamper-ev-select"
                value={targetEvidenceCode}
                onChange={(e) => setTargetEvidenceCode(e.target.value)}
                className="h-11 rounded-lg px-3 text-sm"
              >
                {overview.evidences.map((ev) => (
                  <option key={ev.code} value={ev.code}>
                    {ev.code} ({ev.fileName})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink" htmlFor="custom-tamper-text">
                Isi Pengganti Opsional (kosongkan untuk flipping otomatis 1 byte)
              </label>
              <textarea
                id="custom-tamper-text"
                rows={3}
                value={customContent}
                onChange={(e) => setCustomContent(e.target.value)}
                placeholder="Kosongkan untuk mengubah 1 byte secara otomatis (misal 192.168.10.44 menjadi 192.168.10.45)"
                className="rounded-lg p-3 text-xs font-mono"
              />
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy || !targetEvidenceCode}
                onClick={() =>
                  runAction(
                    () => api.tamperOffChain(targetEvidenceCode, customContent || undefined),
                    `Manipulasi off-chain pada ${targetEvidenceCode} selesai dijalankan.`,
                  )
                }
                className="rounded-lg bg-danger-solid text-white px-5 py-2.5 text-xs font-bold hover:opacity-90 disabled:opacity-50"
              >
                Ubah 1 Byte Berkas (Tamper)
              </button>

              <button
                type="button"
                disabled={busy || !targetEvidenceCode}
                onClick={() =>
                  runAction(
                    () => api.restoreOffChain(targetEvidenceCode),
                    `Berkas ${targetEvidenceCode} berhasil dipulihkan dari snapshot terverifikasi.`,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt text-white px-5 py-2.5 text-xs font-bold hover:opacity-90 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Pulihkan dari Snapshot Sah
              </button>
            </div>
          </div>

          {/* Live Detection Output & Avalanche Diff */}
          <div className="xl:col-span-7 bento-card p-6 flex flex-col gap-4">
            {fileReport?.intact ? (
              <div className="rounded-lg bg-elevated border border-subtle p-5 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-lime-text shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-ink">
                    {fileReport.code} ({fileReport.fileName}) dalam kondisi utuh 100%
                  </div>
                  <p className="text-xs text-muted mt-1">
                    Hash SHA-256 berkas di penyimpanan lokal sama persis dengan sidik jari on-chain. Klik tombol &quot;Ubah 1 Byte Berkas (Tamper)&quot; di kiri untuk menguji efek avalanche 256-bit.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-danger-bg border border-danger p-5 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-extrabold text-danger">
                    Manipulasi terdeteksi pada {fileReport?.code ?? targetEvidenceCode}
                  </div>
                  <p className="text-xs text-ink mt-1">
                    Hash berkas fisik di penyimpanan lokal tidak cocok dengan hash SHA-256 yang telah disegel pada rantai Proof of Work.
                  </p>
                </div>
              </div>
            )}

            {fileReport?.avalanche && <AvalancheMatrix diff={fileReport.avalanche} />}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* On-Chain Attack Controls */}
          <div className="xl:col-span-5 bento-card p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-danger font-bold text-sm">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span>Simulasi Ubah Ledger & Uji Ketahanan ECDSA</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink" htmlFor="tamper-block-idx">
                Pilih Blok Target di Ledger
              </label>
              <select
                id="tamper-block-idx"
                value={targetBlockIndex}
                onChange={(e) => setTargetBlockIndex(Number(e.target.value))}
                className="h-11 rounded-lg px-3 text-sm font-mono"
              >
                {overview.blocks.map((b) => (
                  <option key={b.index} value={b.index}>
                    Blok #{b.index} · {b.eventType} ({b.evidenceCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink" htmlFor="tamper-summary">
                Modifikasi Ringkasan Payload Blok
              </label>
              <textarea
                id="tamper-summary"
                rows={3}
                value={tamperedSummary}
                onChange={(e) => setTamperedSummary(e.target.value)}
                className="rounded-lg p-3 text-xs"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.tamperOnChainBlock({
                        blockIndex: targetBlockIndex,
                        tamperedSummary,
                      }),
                    `Payload Blok #${targetBlockIndex} dimodifikasi di blockchain.json.`,
                  )
                }
                className="rounded-lg bg-danger-solid text-white px-5 py-2.5 text-xs font-bold hover:opacity-90 disabled:opacity-50"
              >
                1. Ubah Isi Blok Langsung (On-Chain Tamper)
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.simulateAttackerRemine(targetBlockIndex),
                    `Penyerang menghitung ulang Proof of Work dari Blok #${targetBlockIndex} tanpa kunci privat.`,
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-elevated border border-subtle px-5 py-2.5 text-xs font-bold text-ink hover:border-cobalt disabled:opacity-50"
              >
                <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                2. Uji Penyerang Re-Mine PoW Tanpa Kunci Privat
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => api.restoreLedgerSnapshot(),
                    'Buku besar blockchain dipulihkan dari snapshot terverifikasi.',
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cobalt text-white px-5 py-2.5 text-xs font-bold hover:opacity-90 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                3. Pulihkan Ledger Sah
              </button>
            </div>
          </div>

          {/* On-Chain Cascade Diagnostics */}
          <div className="xl:col-span-7 bento-card p-6 flex flex-col gap-3">
            <h2 className="text-base font-extrabold text-ink">
              Hasil Audit Efek Domino & Tanda Tangan ECDSA P-256
            </h2>
            <p className="text-xs text-muted">
              Tahap 1 mematahkan hash blok dan tautan berikutnya. Pada tahap 2, walau penyerang menghitung ulang PoW ({'0'.repeat(overview.config.difficulty)}) tanpa kunci privat otoritas sehingga hash kembali cocok, <span className="font-bold text-ink">verifikasi ECDSA P-256 tetap menggagalkan pemalsuan</span>.
            </p>

            {brokenBlocks.length === 0 ? (
              <div className="rounded-lg bg-elevated border border-subtle p-4 text-xs text-lime-text font-semibold">
                Seluruh {overview.blocks.length} blok pada buku besar berstatus sah (Hash, PoW, Previous Hash, dan ECDSA P-256 valid).
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {overview.validation.blockValidations.map((bv) => (
                  <div
                    key={bv.index}
                    className={`rounded-lg p-4 border text-xs ${
                      bv.overallValid
                        ? 'bg-elevated border-subtle text-ink'
                        : 'bg-danger-bg border-danger text-ink'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-bold">
                      <span>Blok #{bv.index} ({bv.evidenceCode})</span>
                      <div className="flex flex-wrap gap-2">
                        <span className={bv.hashValid ? 'text-lime-text' : 'text-danger'}>
                          HASH:{bv.hashValid ? 'OK' : 'GAGAL'}
                        </span>
                        <span className={bv.powValid ? 'text-lime-text' : 'text-danger'}>
                          POW:{bv.powValid ? 'OK' : 'GAGAL'}
                        </span>
                        <span
                          className={
                            bv.prevHashValid && !bv.cascadeBroken ? 'text-lime-text' : 'text-danger'
                          }
                        >
                          LINK:{bv.prevHashValid && !bv.cascadeBroken ? 'OK' : 'PUTUS'}
                        </span>
                        <span className={bv.signatureValid ? 'text-lime-text' : 'text-danger'}>
                          ECDSA:{bv.signatureValid ? 'OK' : 'GAGAL'}
                        </span>
                      </div>
                    </div>
                    {bv.reasons.length > 0 && (
                      <div className="text-danger mt-1.5">{bv.reasons.join(' · ')}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
