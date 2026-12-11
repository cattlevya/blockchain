import React, { useState } from 'react';
import { Blocks, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { formatDateTime } from '../lib/webCrypto';
import type { SystemOverview } from '../types';

interface BlockchainPageProps {
  overview: SystemOverview;
  selectedBlockIndex: number | null;
  onSelectBlock: (idx: number) => void;
  onRefresh: () => Promise<void>;
}

export const BlockchainPage: React.FC<BlockchainPageProps> = ({
  overview,
  selectedBlockIndex,
  onSelectBlock,
  onRefresh,
}) => {
  const [validating, setValidating] = useState(false);
  const { blocks, validation } = overview;
  const valMap = new Map(validation.blockValidations.map((v) => [v.index, v]));

  const currentIndex =
    selectedBlockIndex !== null && blocks.some((b) => b.index === selectedBlockIndex)
      ? selectedBlockIndex
      : blocks[blocks.length - 1]?.index ?? 0;

  const activeBlock = blocks.find((b) => b.index === currentIndex) ?? blocks[0];
  const activeVal = activeBlock ? valMap.get(activeBlock.index) : undefined;

  async function handleRunValidation() {
    setValidating(true);
    try {
      await onRefresh();
    } finally {
      setValidating(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Top Validation Banner */}
      <div className="bento-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
              validation.systemHealthy
                ? 'bg-cobalt text-white'
                : 'bg-danger-solid text-white'
            }`}
          >
            <Blocks className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-ink">
              Buku Besar Proof of Work ({blocks.length} Blok)
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Status terakhir diperiksa: {formatDateTime(validation.checkedAt)} ·{' '}
              {validation.validBlocks}/{validation.totalBlocks} blok lulus 5 lapis verifikasi
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRunValidation}
          disabled={validating}
          className="inline-flex items-center gap-2 rounded-lg bg-cobalt text-white px-5 py-2.5 text-sm font-bold hover:opacity-90 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${validating ? 'animate-spin' : ''}`} aria-hidden="true" />
          {validating ? 'Memvalidasi Rantai...' : 'Validasi Seluruh Rantai'}
        </button>
      </div>

      {/* Horizontal Linked Chain Cards */}
      <div className="bento-card p-5 overflow-x-auto">
        <div className="flex items-stretch gap-3 min-w-max">
          {blocks.map((blk, i) => {
            const v = valMap.get(blk.index);
            const ok = v?.overallValid ?? true;
            const selected = blk.index === activeBlock?.index;

            return (
              <React.Fragment key={blk.index}>
                <button
                  type="button"
                  onClick={() => onSelectBlock(blk.index)}
                  className={`w-56 rounded-lg p-4 text-left border transition-colors flex flex-col justify-between gap-3 ${
                    selected
                      ? 'bg-cobalt border-transparent text-white'
                      : !ok
                      ? 'bg-danger-bg border-danger text-ink'
                      : 'bg-elevated border-subtle text-ink hover:border-cobalt'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-extrabold">Blok #{blk.index}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        !ok
                          ? 'bg-danger-solid text-white'
                          : selected
                          ? 'bg-[#CCF352] text-[#141517]'
                          : 'bg-surface text-lime-text border border-subtle'
                      }`}
                    >
                      {blk.eventType}
                    </span>
                  </div>

                  <div className="space-y-1 font-mono text-[11px]">
                    <div className={selected ? 'text-white/90' : 'text-muted'}>
                      Kode: {blk.evidenceCode}
                    </div>
                    <div className="truncate">Hash: {blk.hash.slice(0, 18)}...</div>
                    <div className={selected ? 'text-white/90' : 'text-muted'}>
                      Nonce: {blk.nonce.toLocaleString('id-ID')} ({blk.miningDurationMs} ms)
                    </div>
                  </div>
                </button>
                {i < blocks.length - 1 && (
                  <div className="flex items-center text-muted font-mono text-sm select-none">
                    -&gt;
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Selected Block Detailed Proof */}
      {activeBlock && activeVal && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 bento-card p-6 flex flex-col gap-4">
            <h2 className="text-base font-extrabold text-ink">
              Status Verifikasi Blok #{activeBlock.index}
            </h2>

            <div className="flex flex-col gap-2.5 text-xs">
              {(
                [
                  ['Hash SHA-256 Blok Cocok', activeVal.hashValid],
                  [
                    `Prefix Proof of Work (${'0'.repeat(activeBlock.difficulty)})`,
                    activeVal.powValid,
                  ],
                  [
                    'Tautan Previous Hash & Rantai Pendahulu',
                    activeVal.prevHashValid && !activeVal.cascadeBroken,
                  ],
                  [
                    `Tanda Tangan ECDSA P-256 (${activeBlock.signerId})`,
                    activeVal.signatureValid,
                  ],
                  ['Kesesuaian Berkas Fisik Penyimpanan', activeVal.fileValid],
                ] as const
              ).map(([label, pass]) => (
                <div
                  key={label}
                  className={`rounded-lg px-4 py-3 border flex items-center justify-between gap-2 ${
                    pass
                      ? 'bg-elevated border-subtle text-ink'
                      : 'bg-danger-bg border-danger text-danger font-bold'
                  }`}
                >
                  <span>{label}</span>
                  <span className="inline-flex items-center gap-1 font-mono font-bold">
                    {pass ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-lime-text" aria-hidden="true" />
                        SAH
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-4 h-4 text-danger" aria-hidden="true" />
                        GAGAL
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>

            {activeVal.reasons.length > 0 && (
              <div className="rounded-lg bg-danger-bg border border-danger p-4 text-xs text-danger space-y-1">
                <div className="font-bold">Rincian temuan anomali:</div>
                <ul className="list-disc pl-4 space-y-1">
                  {activeVal.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="xl:col-span-7 bento-card p-6 flex flex-col gap-3 text-xs">
            <h2 className="text-base font-extrabold text-ink">
              Inspeksi Header & Payload Kriptografis
            </h2>

            <div className="bento-subcard p-3.5 space-y-1.5 font-mono">
              <div className="text-muted font-sans font-semibold">Previous hash:</div>
              <div className="break-all text-ink">{activeBlock.previousHash}</div>
              <div className="text-muted font-sans font-semibold pt-1">
                Hash tersimpan (blockchain.json):
              </div>
              <div className="break-all text-lime-text font-semibold">{activeBlock.hash}</div>
              <div className="text-muted font-sans font-semibold pt-1">
                Hash dihitung ulang saat ini:
              </div>
              <div
                className={`break-all font-semibold ${
                  activeVal.hashValid ? 'text-ink' : 'text-danger'
                }`}
              >
                {activeVal.recomputedHash}
              </div>
              <div className="text-muted font-sans font-semibold pt-1">
                Tanda tangan DER ECDSA P-256:
              </div>
              <div className="break-all text-ink">{activeBlock.signature}</div>
            </div>

            <div>
              <div className="font-bold text-ink mb-1.5">Payload transaksi tersimpan:</div>
              <pre className="bento-subcard p-3.5 font-mono text-xs overflow-x-auto text-ink whitespace-pre-wrap">
                {JSON.stringify(activeBlock.payload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
