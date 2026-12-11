import React, { useState } from 'react';
import { Check, Copy, Gauge, KeyRound, Play, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/webCrypto';
import type { BenchmarkRow, SystemOverview } from '../types';

interface AuthoritiesPageProps {
  overview: SystemOverview;
  activeAuthorityId: string;
  onChangeAuthority: (id: string) => void;
  onRefresh: () => Promise<void>;
}

export const AuthoritiesPage: React.FC<AuthoritiesPageProps> = ({
  overview,
  activeAuthorityId,
  onChangeAuthority,
  onRefresh,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [difficultyBusy, setDifficultyBusy] = useState(false);
  const [benchBusy, setBenchBusy] = useState(false);
  const [benchRows, setBenchRows] = useState<BenchmarkRow[]>([]);
  const [resetBusy, setResetBusy] = useState(false);

  async function handleCopyPem(id: string, pem: string) {
    await navigator.clipboard.writeText(pem);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function handleSetDifficulty(nextDiff: number) {
    setDifficultyBusy(true);
    try {
      await api.setDifficulty(nextDiff);
      await onRefresh();
    } finally {
      setDifficultyBusy(false);
    }
  }

  async function handleRunBenchmark() {
    setBenchBusy(true);
    try {
      const res = await api.runPowBenchmark();
      setBenchRows(res.results);
    } finally {
      setBenchBusy(false);
    }
  }

  async function handleResetDemo() {
    setResetBusy(true);
    try {
      await api.resetSystem();
      await onRefresh();
    } finally {
      setResetBusy(false);
    }
  }

  const maxBenchMs = Math.max(1, ...benchRows.map((r) => r.durationMs));

  return (
    <div className="flex flex-col gap-5">
      {/* Authority Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {overview.authorities.map((auth) => {
          const isCurrent = auth.id === activeAuthorityId;
          return (
            <div
              key={auth.id}
              className={`bento-card p-6 flex flex-col gap-3 border ${
                isCurrent ? 'border-cobalt' : 'border-subtle'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-cobalt text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">
                    {auth.code}
                  </div>
                  <div>
                    <div className="font-bold text-base text-ink">
                      {auth.name}{' '}
                      <span className="font-mono text-xs text-muted">[{auth.id}]</span>
                    </div>
                    <div className="text-xs text-muted">{auth.role}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onChangeAuthority(auth.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors shrink-0 ${
                    isCurrent
                      ? 'bg-lime text-lime-ink'
                      : 'bg-elevated border border-subtle text-ink hover:border-cobalt'
                  }`}
                >
                  {isCurrent ? 'Sedang Aktif' : 'Gunakan Peran Ini'}
                </button>
              </div>

              <div className="bento-subcard p-3 font-mono text-[11px] space-y-1">
                <div className="text-muted font-sans font-semibold">
                  Sidik kunci publik ECDSA P-256:
                </div>
                <div className="text-ink font-semibold break-all">{auth.fingerprint}</div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted">Kurva: prime256v1 (SPKI PEM)</span>
                <button
                  type="button"
                  onClick={() => handleCopyPem(auth.id, auth.publicKeyPem)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-elevated border border-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:border-cobalt"
                >
                  {copiedId === auth.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-lime-text" aria-hidden="true" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Salin Public Key PEM
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Difficulty Configuration & Live Benchmark */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-5 bento-card p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Gauge className="w-5 h-5 text-accent-text" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-ink">
              Pengaturan Difficulty & Benchmark PoW
            </h2>
          </div>
          <p className="text-xs text-muted">
            Menentukan jumlah karakter angka nol di awal hash SHA-256 yang wajib dipenuhi saat penyegelan blok baru.
          </p>

          <div className="flex flex-wrap gap-2">
            {[2, 3, 4, 5].map((d) => (
              <button
                key={d}
                type="button"
                disabled={difficultyBusy}
                onClick={() => handleSetDifficulty(d)}
                className={`rounded-lg px-3.5 py-2 text-xs font-mono font-bold transition-colors ${
                  overview.config.difficulty === d
                    ? 'bg-lime text-lime-ink'
                    : 'bg-elevated border border-subtle text-ink hover:border-cobalt'
                }`}
              >
                Difficulty {d} ({'0'.repeat(d)})
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-subtle flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunBenchmark}
              disabled={benchBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt text-white px-4 py-2 text-xs font-bold hover:opacity-90 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              {benchBusy ? 'Menjalankan Benchmark...' : 'Jalankan Benchmark PoW (Diff 1..4)'}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-elevated border border-subtle px-4 py-2 text-xs font-bold text-ink hover:border-danger disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Data Demo Awal
            </button>
          </div>

          {benchRows.length > 0 && (
            <div className="bento-subcard p-4 space-y-3">
              <div className="text-xs font-bold text-ink">
                Berapa kenaikan waktu mining saat difficulty PoW dinaikkan (1 sampai 4)?
              </div>

              <div className="space-y-2">
                {benchRows.map((r) => {
                  const pct = Math.max(8, Math.round((r.durationMs / maxBenchMs) * 100));
                  return (
                    <div key={r.difficulty} className="space-y-1 text-[11px] font-mono">
                      <div className="flex justify-between text-ink">
                        <span>
                          Diff {r.difficulty} ({r.prefix})
                        </span>
                        <span>
                          {r.nonce.toLocaleString('id-ID')} nonce · {r.durationMs} ms
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded bg-surface border border-subtle overflow-hidden">
                        <div
                          className="h-full bg-cobalt rounded"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Security Audit Logs */}
        <div className="xl:col-span-7 bento-card p-6 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-accent-text" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-ink">
              Log Audit Keamanan Sistem ({overview.auditLogs.length} Catatan Terbaru)
            </h2>
          </div>

          <div className="flex flex-col gap-2 max-h-96 overflow-y-auto pr-1">
            {overview.auditLogs.map((log) => (
              <div
                key={log.id}
                className={`rounded-lg p-3.5 border text-xs ${
                  log.severity === 'CRITICAL'
                    ? 'bg-danger-bg border-danger'
                    : 'bg-elevated border-subtle'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                  <span
                    className={`font-bold ${
                      log.severity === 'CRITICAL'
                        ? 'text-danger'
                        : log.severity === 'SUCCESS'
                        ? 'text-lime-text'
                        : 'text-accent-text'
                    }`}
                  >
                    {log.action} · {log.target}
                  </span>
                  <span className="text-muted">{formatDateTime(log.timestamp)}</span>
                </div>
                <div className="text-ink mt-1">{log.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
