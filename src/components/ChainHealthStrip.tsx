import React from 'react';
import { Link2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import type { BlockValidation } from '../types';

interface ChainHealthStripProps {
  validations: BlockValidation[];
  chainValid: boolean;
  firstBrokenBlockIndex: number | null;
  onSelectBlock?: (index: number) => void;
}

export const ChainHealthStrip: React.FC<ChainHealthStripProps> = ({
  validations,
  chainValid,
  firstBrokenBlockIndex,
  onSelectBlock,
}) => {
  return (
    <section className="bento-card p-5 flex flex-col gap-3.5" aria-label="Peta tautan blok rantai">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-accent-text" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">
            Tautan Blok Kriptografis (#0 sampai #{Math.max(0, validations.length - 1)})
          </h2>
        </div>
        {chainValid ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-elevated border border-subtle px-3 py-1 font-mono text-xs font-bold text-lime-text">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Seluruh Tautan Sah
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-bg border border-danger px-3 py-1 font-mono text-xs font-bold text-danger">
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            Tautan Putus di Blok #{firstBrokenBlockIndex ?? '?'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
        {validations.map((v) => {
          const ok = v.overallValid;
          return (
            <button
              key={v.index}
              type="button"
              onClick={() => onSelectBlock?.(v.index)}
              title={`Inspeksi Blok #${v.index}: ${ok ? 'Hash, PoW, ECDSA, dan berkas sah' : v.reasons.join('; ')}`}
              className={`rounded-lg p-3 text-left border transition-colors ${
                ok
                  ? 'bg-elevated border-subtle hover:border-cobalt'
                  : 'bg-danger-bg border-danger hover:opacity-90'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-bold text-ink">Blok #{v.index}</span>
                <span
                  className={`font-mono text-[11px] font-bold ${
                    ok ? 'text-lime-text' : 'text-danger'
                  }`}
                >
                  {ok ? 'SAH' : 'GAGAL'}
                </span>
              </div>
              <div className="text-[11px] font-mono text-muted mt-1 truncate">
                {v.eventType} · {v.evidenceCode}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
