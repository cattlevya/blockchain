import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatBytes, formatDateTime } from '../lib/webCrypto';
import type { EvidenceDetailResponse, SystemOverview } from '../types';
import { AvalancheMatrix } from '../components/AvalancheMatrix';
import { EmptyState, ErrorState, LoadingState } from '../components/StateCards';

interface RegistryPageProps {
  overview: SystemOverview;
  selectedCode: string | null;
  onSelectCode: (code: string) => void;
  activeAuthorityId: string;
  searchQuery: string;
  onRefresh: () => Promise<void>;
}

export const RegistryPage: React.FC<RegistryPageProps> = ({
  overview,
  selectedCode,
  onSelectCode,
  activeAuthorityId,
  searchQuery,
  onRefresh,
}) => {
  const [detail, setDetail] = useState<EvidenceDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [toAuthorityId, setToAuthorityId] = useState('AF-02');
  const [transferLocation, setTransferLocation] = useState('');
  const [transferNotes, setTransferNotes] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferMessage, setTransferMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const fileReportMap = new Map(overview.validation.fileReports.map((f) => [f.code, f]));

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return overview.evidences.filter(
      (ev) =>
        !q ||
        ev.code.toLowerCase().includes(q) ||
        ev.title.toLowerCase().includes(q) ||
        ev.fileName.toLowerCase().includes(q) ||
        ev.caseNumber.toLowerCase().includes(q),
    );
  }, [overview.evidences, searchQuery]);

  const effectiveCode = selectedCode ?? filteredList[0]?.code ?? null;

  useEffect(() => {
    if (!effectiveCode) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    setDetailError(null);
    api
      .getEvidenceDetail(effectiveCode)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          const candidate =
            res.authorities.find((a) => a.id !== res.evidence.currentCustodian)?.id ??
            res.authorities[0]?.id ??
            'AF-02';
          setToAuthorityId(candidate);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(err instanceof Error ? err.message : 'Gagal memuat detail bukti');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveCode, overview.blocks.length, overview.validation.checkedAt]);

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setTransferBusy(true);
    setTransferMessage(null);
    try {
      await api.transferCustody(detail.evidence.code, {
        toAuthorityId,
        signerId: activeAuthorityId,
        location: transferLocation.trim(),
        notes: transferNotes.trim(),
      });
      setTransferLocation('');
      setTransferNotes('');
      await onRefresh();
      setTransferMessage({
        type: 'ok',
        text: `Serah-terima hak simpan ke ${toAuthorityId} disegel ke blok PoW baru.`,
      });
    } catch (err) {
      setTransferMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mencatat serah-terima',
      });
    } finally {
      setTransferBusy(false);
    }
  }

  function handleExportJson() {
    if (!detail) return;
    const blob = new Blob([JSON.stringify(detail, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Berita_Acara_${detail.evidence.code}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left List of Registered Evidence */}
      <div className="xl:col-span-4 bento-card p-5 flex flex-col gap-3 no-print">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">Registri Barang Bukti</h2>
          <span className="font-mono text-xs text-muted">{filteredList.length} berkas</span>
        </div>

        {filteredList.length === 0 ? (
          <EmptyState
            title={searchQuery ? `Tidak ada bukti untuk "${searchQuery}"` : 'Belum ada barang bukti'}
            description="Periksa kembali kata kunci kode kasus atau tambahkan barang bukti baru."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {filteredList.map((ev) => {
              const rep = fileReportMap.get(ev.code);
              const intact = rep ? rep.intact : true;
              const isSelected = ev.code === effectiveCode;

              return (
                <button
                  key={ev.code}
                  type="button"
                  onClick={() => onSelectCode(ev.code)}
                  className={`rounded-lg p-3.5 text-left border transition-colors ${
                    isSelected
                      ? 'bg-cobalt border-transparent text-white'
                      : !intact
                      ? 'bg-danger-bg border-danger text-ink'
                      : 'bg-elevated border-subtle text-ink hover:border-cobalt'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold">{ev.code}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        !intact
                          ? 'bg-danger-solid text-white'
                          : isSelected
                          ? 'bg-[#CCF352] text-[#141517]'
                          : 'bg-surface text-lime-text border border-subtle'
                      }`}
                    >
                      {intact ? 'UTUH' : 'ANOMALI'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold mt-1">{ev.title}</div>
                  <div
                    className={`text-xs font-mono mt-1 truncate ${
                      isSelected ? 'text-white/90' : 'text-muted'
                    }`}
                  >
                    Pemegang: {ev.currentCustodian} · {ev.fileName}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Split Forensic Inspector & Custody Transfer Form */}
      <div className="xl:col-span-8 flex flex-col gap-5">
        {loadingDetail && <LoadingState title="Memuat jejak Chain of Custody..." />}
        {detailError && <ErrorState title="Gagal memuat detail" message={detailError} />}

        {!loadingDetail && !detailError && detail && (
          <>
            <div className="bento-card p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-accent-text">
                      {detail.evidence.code}
                    </span>
                    <span className="text-xs font-mono text-muted">
                      {detail.evidence.caseNumber}
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-ink mt-1">{detail.evidence.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-elevated border border-subtle px-4 py-2 text-xs font-bold text-ink hover:border-cobalt"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Ekspor Berita Acara JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt text-white px-4 py-2 text-xs font-bold hover:opacity-90"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    Cetak / Simpan PDF
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="bento-subcard p-3">
                  <div className="text-muted">Nama Berkas</div>
                  <div className="font-mono font-semibold text-ink mt-1 break-all">
                    {detail.evidence.fileName}
                  </div>
                </div>
                <div className="bento-subcard p-3">
                  <div className="text-muted">Ukuran & Kategori</div>
                  <div className="font-semibold text-ink mt-1">
                    {formatBytes(detail.evidence.fileSize)} · {detail.evidence.category}
                  </div>
                </div>
                <div className="bento-subcard p-3">
                  <div className="text-muted">Pemegang Saat Ini</div>
                  <div className="font-mono font-bold text-lime-text mt-1">
                    {detail.evidence.currentCustodian}
                  </div>
                </div>
                <div className="bento-subcard p-3">
                  <div className="text-muted">Status Integritas Berkas</div>
                  <div
                    className={`font-bold mt-1 flex items-center gap-1 ${
                      detail.fileReport?.intact ? 'text-lime-text' : 'text-danger'
                    }`}
                  >
                    {detail.fileReport?.intact ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Sah Cocok SHA-256
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        Anomali Hash Berubah
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="bento-subcard p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-muted">Hash SHA-256 on-chain:</div>
                <div className="font-mono break-all text-ink font-semibold">
                  {detail.evidence.sha256}
                </div>
                <div className="text-muted pt-1">
                  Lokasi akuisisi: <span className="text-ink">{detail.evidence.location}</span>
                </div>
              </div>

              {detail.fileReport?.avalanche && (
                <AvalancheMatrix diff={detail.fileReport.avalanche} />
              )}

              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-ink mb-2">
                  <FileText className="w-4 h-4 text-accent-text" aria-hidden="true" />
                  <span>Pratinjau Isi Berkas di Penyimpanan Lokal</span>
                </div>
                <pre className="bento-subcard p-3.5 text-xs font-mono overflow-x-auto max-h-48 text-ink whitespace-pre-wrap">
                  {detail.previewText || '(Berkas kosong atau tidak terbaca)'}
                </pre>
              </div>
            </div>

            {/* Chain of Custody Timeline */}
            <div className="bento-card p-6 flex flex-col gap-4">
              <h2 className="text-base font-bold text-ink">
                Jejak Kronologis Chain of Custody ({detail.timeline.length} Blok)
              </h2>
              <div className="flex flex-col gap-3">
                {detail.timeline.map(({ block, validation }) => (
                  <div
                    key={block.index}
                    className={`rounded-lg p-4 border ${
                      validation?.overallValid
                        ? 'bg-elevated border-subtle'
                        : 'bg-danger-bg border-danger'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-cobalt text-white font-mono text-xs font-bold">
                          Blok #{block.index} · {block.eventType}
                        </span>
                        <span className="font-mono text-xs text-muted">
                          {formatDateTime(block.timestamp)}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          validation?.overallValid ? 'text-lime-text' : 'text-danger'
                        }`}
                      >
                        {validation?.overallValid ? 'ECDSA & PoW Valid' : 'Anomali Terdeteksi'}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink mt-2">{block.payload.summary}</p>
                    <p className="text-xs text-muted mt-1">{block.payload.notes}</p>
                    <div className="mt-2 font-mono text-[11px] text-muted break-all">
                      Penanda Tangan: {block.signerId} · Nonce: {block.nonce} · Hash Blok:{' '}
                      {block.hash}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Custody Transfer Form */}
            <form onSubmit={handleTransfer} className="bento-card p-6 flex flex-col gap-4 no-print">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-accent-text" aria-hidden="true" />
                  <h2 className="text-base font-bold text-ink">
                    Catat Serah-Terima Hak Simpan (Transfer Custody)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTransferLocation('Laboratorium Forensik Digital Lantai 3');
                    setTransferNotes('Serah-terima fisik barang bukti terverifikasi SHA-256.');
                  }}
                  className="rounded-lg bg-elevated border border-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:border-cobalt"
                >
                  Isi Template Serah-Terima
                </button>
              </div>
              <p className="text-xs text-muted">
                Setiap pemindahan hak simpan akan ditandatangani ECDSA P-256 oleh{' '}
                <span className="font-mono font-bold text-ink">[{activeAuthorityId}]</span> dan
                ditambang menjadi blok Proof of Work baru.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink" htmlFor="to-auth">
                    Otoritas Penerima
                  </label>
                  <select
                    id="to-auth"
                    value={toAuthorityId}
                    onChange={(e) => setToAuthorityId(e.target.value)}
                    className="h-11 rounded-lg px-3 text-sm"
                  >
                    {detail.authorities
                      .filter((a) => a.id !== detail.evidence.currentCustodian)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          [{a.id}] {a.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-ink" htmlFor="transfer-loc">
                    Lokasi Serah-Terima
                  </label>
                  <input
                    id="transfer-loc"
                    type="text"
                    value={transferLocation}
                    onChange={(e) => setTransferLocation(e.target.value)}
                    placeholder="Contoh: Laboratorium Forensik Digital Lantai 3"
                    required
                    className="h-11 rounded-lg px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-ink" htmlFor="transfer-notes">
                  Berita Acara Serah-Terima
                </label>
                <textarea
                  id="transfer-notes"
                  rows={2}
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder="Tuliskan kondisi fisik barang bukti dan hasil pencocokan SHA-256..."
                  required
                  className="rounded-lg p-3 text-sm"
                />
              </div>

              {transferMessage && (
                <div
                  className={`rounded-lg px-4 py-2.5 text-xs font-semibold border ${
                    transferMessage.type === 'ok'
                      ? 'bg-elevated border-subtle text-lime-text'
                      : 'bg-danger-bg border-danger text-danger'
                  }`}
                >
                  {transferMessage.text}
                </div>
              )}

              <div>
                <button
                  type="submit"
                  disabled={transferBusy}
                  className="rounded-lg bg-cobalt text-white px-6 py-2.5 text-sm font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {transferBusy ? 'Menyegel Blok PoW...' : 'Tandatangani & Catat Serah-Terima'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
