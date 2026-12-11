import React from 'react';
import { AlertTriangle, FileSearch, RefreshCw } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="bento-card p-8 text-center flex flex-col items-center gap-3">
    <div className="w-11 h-11 rounded-lg bg-elevated border border-subtle flex items-center justify-center text-muted">
      <FileSearch className="w-5 h-5" aria-hidden="true" />
    </div>
    <h3 className="text-base font-bold text-ink">{title}</h3>
    <p className="text-sm text-muted max-w-md">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 rounded-lg bg-cobalt text-white px-5 py-2.5 text-sm font-semibold hover:opacity-90"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const LoadingState: React.FC<{ title?: string }> = ({
  title = 'Menghitung SHA-256 dan memvalidasi rantai Proof of Work...',
}) => (
  <div className="bento-card p-6 flex flex-col gap-3" aria-busy="true">
    <div className="text-xs font-mono font-semibold text-lime-text">
      Proses Validasi Kriptografis
    </div>
    <div className="text-base font-bold text-ink">{title}</div>
    <div className="h-3 w-2/3 rounded bg-elevated animate-pulse" />
    <div className="h-16 w-full rounded-lg bg-elevated animate-pulse" />
    <p className="text-xs text-muted">
      Hashing berkas berjalan secara lokal agar berkas asli tidak keluar dari pengendalian node.
    </p>
  </div>
);

export const ErrorState: React.FC<{
  title: string;
  message: string;
  onRetry?: () => void;
}> = ({ title, message, onRetry }) => (
  <div className="rounded-xl bg-danger-bg border border-danger p-6 flex flex-col gap-3">
    <div className="flex items-center gap-2 text-danger text-sm font-bold">
      <AlertTriangle className="w-4 h-4" aria-hidden="true" />
      <span>{title}</span>
    </div>
    <p className="text-sm text-ink">{message}</p>
    {onRetry && (
      <div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-lg bg-danger-solid text-white px-4 py-2 text-xs font-semibold hover:opacity-90"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Coba Validasi Ulang
        </button>
      </div>
    )}
  </div>
);
