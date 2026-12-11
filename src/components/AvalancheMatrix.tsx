import React from 'react';
import type { AvalancheDiff } from '../types';

interface AvalancheMatrixProps {
  diff: AvalancheDiff;
}

export const AvalancheMatrix: React.FC<AvalancheMatrixProps> = ({ diff }) => {
  return (
    <div className="bento-subcard p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink">
            Analisis Efek Avalanche SHA-256 (64 Karakter Hex / 256 Bit)
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Kotak merah menandai posisi heksadesimal yang berubah akibat modifikasi data
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="rounded-full bg-danger-bg text-danger border border-danger px-3 py-1 font-bold">
            {diff.changedHexCount}/{diff.totalHex} Hex Berubah
          </span>
          <span className="rounded-full bg-surface border border-subtle px-3 py-1 font-bold text-ink">
            {diff.changedBitCount}/{diff.totalBits} Bit ({diff.avalanchePercent}%)
          </span>
        </div>
      </div>

      <div className="space-y-1.5 text-xs font-mono">
        <div className="text-lime-text font-semibold">Hash tersimpan di rantai (sah):</div>
        <div className="break-all bg-surface border border-subtle rounded-lg px-3 py-2 text-ink">
          {diff.expectedHash}
        </div>
        <div className="text-danger font-semibold pt-1">Hash dihitung ulang saat ini (berubah):</div>
        <div className="grid grid-cols-16 sm:grid-cols-32 gap-1 bg-surface border border-subtle rounded-lg p-2.5">
          {diff.cells.map((cell) => (
            <div
              key={cell.index}
              title={`Posisi ${cell.index}: diharapkan '${cell.expected}', aktual '${cell.actual}'`}
              className={`h-6 rounded flex items-center justify-center text-[11px] font-bold ${
                cell.changed ? 'bg-danger-solid text-white' : 'bg-elevated text-muted'
              }`}
            >
              {cell.actual}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
