import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { formatBytes, formatDateTime } from '../lib/webCrypto';
import type { PageId, SystemOverview } from '../types';
import { ChainHealthStrip } from '../components/ChainHealthStrip';
import { EmptyState } from '../components/StateCards';

interface DashboardPageProps {
  overview: SystemOverview;
  searchQuery: string;
  onNavigate: (page: PageId) => void;
  onInspectEvidence: (code: string) => void;
  onInspectBlock: (index: number) => void;
  onRefresh: () => Promise<void>;
}

type FilterTab = 'ALL' | 'INTACT' | 'TAMPERED';

export const DashboardPage: React.FC<DashboardPageProps> = ({
  overview,
  searchQuery,
  onNavigate,
  onInspectEvidence,
  onInspectBlock,
  onRefresh,
}) => {
  const [filterTab, setFilterTab] = useState<FilterTab>('ALL');
  const [auditing, setAuditing] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const { validation, evidences, blocks, config } = overview;
  const fileReportMap = new Map(validation.fileReports.map((f) => [f.code, f]));
  const blockValMap = new Map(validation.blockValidations.map((v) => [v.index, v]));

  const filteredEvidences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evidences.filter((ev) => {
      const rep = fileReportMap.get(ev.code);
      const isIntact = rep ? rep.intact : true;
      if (filterTab === 'INTACT' && !isIntact) return false;
      if (filterTab === 'TAMPERED' && isIntact) return false;
      if (!q) return true;
      return (
        ev.code.toLowerCase().includes(q) ||
        ev.title.toLowerCase().includes(q) ||
        ev.fileName.toLowerCase().includes(q) ||
        ev.caseNumber.toLowerCase().includes(q)
      );
    });
  }, [evidences, filterTab, searchQuery, validation.fileReports]);

  const recentBlocks = useMemo(() => [...blocks].reverse().slice(0, 5), [blocks]);

  async function handleRunAudit() {
    setAuditing(true);
    try {
      await onRefresh();
    } finally {
      setAuditing(false);
    }
  }

  async function handleCopyHash(code: string, sha256: string) {
    await navigator.clipboard.writeText(sha256);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Row 1: Decision-Oriented Validation Summary + Chronological Block Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section
          className={`xl:col-span-7 bento-card p-6 flex flex-col justify-between gap-5 ${
            !validation.systemHealthy ? 'border-danger bg-danger-bg' : ''
          }`}
          aria-label="Ringkasan status verifikasi sistem"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-2 text-xs font-mono font-bold">
                {validation.systemHealthy ? (
                  <span className="text-lime-text inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Status Audit: Seluruh Bukti & Rantai Sah
                  </span>
                ) : (
                  <span className="text-danger inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    Peringatan Keamanan: Integritas Terkompromi
                  </span>
                )}
              </div>

              <h2 className="text-lg sm:text-xl font-extrabold text-ink">
                {validation.systemHealthy
                  ? `${validation.intactEvidences} berkas fisik cocok dengan segel SHA-256 pada ${validation.totalBlocks} blok PoW`
                  : `${validation.tamperedEvidences} berkas berubah atau ${validation.brokenBlocks.length} blok rantai gagal diverifikasi`}
              </h2>

              <p className="text-xs text-muted">
                Pemeriksaan terakhir: {formatDateTime(validation.checkedAt)} · Target PoW aktif: prefix{' '}
                <span className="font-mono font-semibold text-ink">
                  {'0'.repeat(config.difficulty)}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunAudit}
              disabled={auditing}
              className="inline-flex items-center gap-2 rounded-lg bg-cobalt text-white px-4 py-2.5 text-xs font-bold hover:opacity-90 disabled:opacity-50 shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${auditing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {auditing ? 'Mengaudit Rantai...' : 'Jalankan Audit Penuh'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bento-subcard p-3.5">
              <div className="text-xs text-muted">Keutuhan Berkas Fisik</div>
              <div
                className={`text-xl font-extrabold font-mono mt-1 ${
                  validation.allFilesIntact ? 'text-lime-text' : 'text-danger'
                }`}
              >
                {validation.intactEvidences} / {validation.totalEvidences} Utuh
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                {validation.integrityPercent}% cocok SHA-256 on-chain
              </div>
            </div>

            <div className="bento-subcard p-3.5">
              <div className="text-xs text-muted">Validitas Blok Rantai PoW</div>
              <div
                className={`text-xl font-extrabold font-mono mt-1 ${
                  validation.chainValid ? 'text-ink' : 'text-danger'
                }`}
              >
                {validation.validBlocks} / {validation.totalBlocks} Sah
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                {validation.firstBrokenBlockIndex !== null
                  ? `Putus mulai Blok #${validation.firstBrokenBlockIndex}`
                  : 'Hash, PoW, & previousHash utuh'}
              </div>
            </div>

            <div className="bento-subcard p-3.5">
              <div className="text-xs text-muted">Tanda Tangan ECDSA P-256</div>
              <div className="text-xl font-extrabold font-mono text-ink mt-1">
                {validation.blockValidations.filter((v) => v.signatureValid).length} /{' '}
                {validation.totalBlocks} Valid
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                Otoritas terdaftar: {overview.authorities.length} node
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-subtle">
            {!validation.systemHealthy && (
              <button
                type="button"
                onClick={() => onNavigate('tamper')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-danger-solid text-white px-4 py-2 text-xs font-bold hover:opacity-90"
              >
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Periksa & Pulihkan di Lab Manipulasi
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('acquire')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-elevated border border-subtle px-4 py-2 text-xs font-bold text-ink hover:border-cobalt"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              Akuisisi Barang Bukti
            </button>
            <button
              type="button"
              onClick={() => onNavigate('verify')}
              className="rounded-lg bg-elevated border border-subtle px-4 py-2 text-xs font-bold text-ink hover:border-cobalt"
            >
              Verifikasi Berkas Independen
            </button>
          </div>
        </section>

        {/* Real Chronological Blockchain Event Feed */}
        <section
          className="xl:col-span-5 bento-card p-6 flex flex-col gap-3"
          aria-label="Aktivitas blok custody terkini"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">Transaksi Rantai Terkini</h2>
              <p className="text-xs text-muted mt-0.5">
                Klik transaksi untuk memeriksa header dan tanda tangan di Explorer Blok
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('blockchain')}
              className="text-xs font-bold text-accent-text hover:underline shrink-0"
            >
              Lihat Semua ({blocks.length})
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {recentBlocks.map((blk) => {
              const v = blockValMap.get(blk.index);
              const ok = v?.overallValid ?? true;
              return (
                <button
                  key={blk.index}
                  type="button"
                  onClick={() => onInspectBlock(blk.index)}
                  className={`rounded-lg p-3 text-left border transition-colors ${
                    ok
                      ? 'bg-elevated border-subtle hover:border-cobalt'
                      : 'bg-danger-bg border-danger hover:opacity-90'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                    <span className="font-bold text-ink">
                      Blok #{blk.index} · {blk.eventType} ({blk.evidenceCode})
                    </span>
                    <span className={`font-bold ${ok ? 'text-lime-text' : 'text-danger'}`}>
                      {ok ? `SAH · ${blk.signerId}` : 'GAGAL'}
                    </span>
                  </div>
                  <div className="text-xs text-muted mt-1 line-clamp-1">{blk.payload.summary}</div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 2: Interactive Chain Link Map */}
      <ChainHealthStrip
        validations={validation.blockValidations}
        chainValid={validation.chainValid}
        firstBrokenBlockIndex={validation.firstBrokenBlockIndex}
        onSelectBlock={onInspectBlock}
      />

      {/* Row 3: Decision-Ready Evidence Registry */}
      <section className="bento-card p-6 flex flex-col gap-4" aria-label="Daftar barang bukti digital">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Barang Bukti Terdaftar</h2>
            <p className="text-xs text-muted mt-0.5">
              Pilih berkas untuk melihat jejak Chain of Custody, pratinjau isi, atau serah-terima hak simpan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status bukti">
            {(
              [
                ['ALL', `Semua (${evidences.length})`],
                ['INTACT', `Utuh (${validation.intactEvidences})`],
                ['TAMPERED', `Anomali (${validation.tamperedEvidences})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterTab(key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  filterTab === key
                    ? 'bg-lime text-lime-ink'
                    : key === 'TAMPERED' && validation.tamperedEvidences > 0
                    ? 'bg-danger-bg text-danger border border-danger'
                    : 'bg-elevated text-ink border border-subtle hover:border-cobalt'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredEvidences.length === 0 ? (
          <EmptyState
            title="Tidak ada barang bukti sesuai filter"
            description="Ubah filter status atau kata kunci pencarian untuk menampilkan kembali daftar barang bukti."
            actionLabel="Tampilkan Semua Bukti"
            onAction={() => setFilterTab('ALL')}
          />
        ) : (
          <>
            {/* Desktop Structured Forensic Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-subtle text-muted">
                    <th className="py-2.5 pr-4 font-semibold">Status & Kode</th>
                    <th className="py-2.5 pr-4 font-semibold">Judul & Berkas Fisik</th>
                    <th className="py-2.5 pr-4 font-semibold">Sidik Jari SHA-256 On-Chain</th>
                    <th className="py-2.5 pr-4 font-semibold">Alur Penguasaan</th>
                    <th className="py-2.5 text-right font-semibold">Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvidences.map((ev) => {
                    const rep = fileReportMap.get(ev.code);
                    const intact = rep ? rep.intact : true;

                    return (
                      <tr
                        key={ev.code}
                        className={`border-b border-subtle last:border-0 ${
                          !intact ? 'bg-danger-bg/60' : ''
                        }`}
                      >
                        <td className="py-3.5 pr-4 align-top">
                          <div className="font-mono font-bold text-ink">{ev.code}</div>
                          <span
                            className={`mt-1 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              intact
                                ? 'bg-elevated border border-subtle text-lime-text'
                                : 'bg-danger-solid text-white'
                            }`}
                          >
                            {intact
                              ? `Utuh · Blok #${ev.blockIndex}`
                              : `Anomali (${rep?.avalanche?.changedHexCount ?? 64}/64 Hex)`}
                          </span>
                        </td>

                        <td className="py-3.5 pr-4 align-top">
                          <div className="font-semibold text-sm text-ink">{ev.title}</div>
                          <div className="font-mono text-muted mt-0.5">
                            {ev.fileName} ({formatBytes(ev.fileSize)})
                          </div>
                          <div className="text-[11px] text-muted mt-0.5">{ev.caseNumber}</div>
                        </td>

                        <td className="py-3.5 pr-4 align-top font-mono">
                          <div className="flex items-center gap-1.5">
                            <span className="text-ink">
                              {ev.sha256.slice(0, 16)}...{ev.sha256.slice(-12)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyHash(ev.code, ev.sha256)}
                              className="p-1.5 rounded-md bg-elevated border border-subtle text-muted hover:text-ink"
                              title={`Salin SHA-256 lengkap ${ev.code}`}
                              aria-label={`Salin hash SHA-256 ${ev.code}`}
                            >
                              {copiedCode === ev.code ? (
                                <Check className="w-3.5 h-3.5 text-lime-text" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </td>

                        <td className="py-3.5 pr-4 align-top font-mono">
                          <div className="text-ink font-semibold">
                            Akuisisi: {ev.acquiredBy}
                          </div>
                          <div className="text-muted mt-0.5">
                            Pemegang saat ini:{' '}
                            <span className="text-ink font-bold">{ev.currentCustodian}</span>
                          </div>
                        </td>

                        <td className="py-3.5 align-top text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onInspectEvidence(ev.code)}
                              className="rounded-lg bg-cobalt text-white px-3.5 py-2 text-xs font-bold hover:opacity-90"
                            >
                              Detail & Custody
                            </button>
                            {!intact && (
                              <button
                                type="button"
                                onClick={() => onNavigate('tamper')}
                                className="rounded-lg bg-danger-solid text-white px-3 py-2 text-xs font-bold hover:opacity-90"
                              >
                                Pulihkan
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (No Horizontal Overflow) */}
            <div className="lg:hidden flex flex-col gap-3">
              {filteredEvidences.map((ev) => {
                const rep = fileReportMap.get(ev.code);
                const intact = rep ? rep.intact : true;

                return (
                  <div
                    key={ev.code}
                    className={`rounded-lg p-4 border flex flex-col gap-2.5 ${
                      intact
                        ? 'bg-elevated border-subtle'
                        : 'bg-danger-bg border-danger'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-ink">{ev.code}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          intact
                            ? 'bg-surface border border-subtle text-lime-text'
                            : 'bg-danger-solid text-white'
                        }`}
                      >
                        {intact ? `Utuh · Blok #${ev.blockIndex}` : 'Anomali Hash'}
                      </span>
                    </div>

                    <div>
                      <div className="text-sm font-bold text-ink">{ev.title}</div>
                      <div className="text-xs font-mono text-muted mt-0.5 break-all">
                        {ev.fileName} · Pemegang: {ev.currentCustodian}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectEvidence(ev.code)}
                      className="min-h-[44px] w-full rounded-lg bg-cobalt text-white text-xs font-bold hover:opacity-90"
                    >
                      Buka Detail & Rantai Custody
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
