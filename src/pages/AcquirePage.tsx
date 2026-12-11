import React, { useState } from 'react';
import { CheckCircle2, FileCode2, FileUp, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { formatBytes, sha256File, sha256Text } from '../lib/webCrypto';
import type { PublicAuthority } from '../types';

interface AcquirePageProps {
  activeAuthorityId: string;
  authorities: PublicAuthority[];
  difficulty: number;
  nextBlockIndex: number;
  lastBlockHash: string;
  onSuccessAcquire: () => Promise<void>;
}

export const AcquirePage: React.FC<AcquirePageProps> = ({
  activeAuthorityId,
  authorities,
  difficulty,
  nextBlockIndex,
  lastBlockHash,
  onSuccessAcquire,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sampleText, setSampleText] = useState('');
  const [sampleFileName, setSampleFileName] = useState('');
  const [localSha256, setLocalSha256] = useState('');
  const [title, setTitle] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [category, setCategory] = useState('Log Sistem & Jaringan');
  const [location, setLocation] = useState('');
  const [extractionNotes, setExtractionNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const signer = authorities.find((a) => a.id === activeAuthorityId);

  async function handleFileSelect(file: File | null) {
    setSelectedFile(file);
    setSampleText('');
    setSampleFileName('');
    setStatusMsg(null);
    if (file) {
      const digest = await sha256File(file);
      setLocalSha256(digest);
    } else {
      setLocalSha256('');
    }
  }

  async function handleLoadSample() {
    const generated = [
      'timestamp,src_ip,dst_port,protocol,action,bytes',
      '2026-02-15T01:02:11Z,203.0.113.88,22,TCP,ALLOW_ADMIN_TUNNEL,4820',
      '2026-02-15T01:05:43Z,203.0.113.88,5432,TCP,DB_DUMP_STREAM,10485760',
      '2026-02-15T01:09:18Z,198.51.100.41,443,TCP,EXFIL_TLS_SESSION,819200',
    ].join('\n');
    setSelectedFile(null);
    setSampleFileName('ekstraksi_log_firewall.csv');
    setSampleText(generated);
    setTitle('Ekstraksi Log Firewall Gateway DMZ');
    setCaseNumber('LP/B/045/II/2026/Dittipidsiber');
    setCategory('Log Sistem & Jaringan');
    setLocation('Router Gateway DMZ, Ruang Server Lantai 2');
    setExtractionNotes(
      'Diekspor read-only menggunakan hardware write-blocker sebelum penyegelan PoW.',
    );
    setStatusMsg(null);
    const digest = await sha256Text(generated);
    setLocalSha256(digest);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile && !sampleText) {
      setStatusMsg({
        type: 'err',
        text: 'Unggah berkas barang bukti atau klik "Muat Contoh Kasus Simulasi" terlebih dahulu.',
      });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      if (selectedFile) {
        fd.append('file', selectedFile);
      } else {
        fd.append('sampleText', sampleText);
        fd.append('sampleFileName', sampleFileName);
      }
      fd.append('title', title.trim());
      fd.append('caseNumber', caseNumber.trim());
      fd.append('category', category);
      fd.append('location', location.trim());
      fd.append('extractionNotes', extractionNotes.trim());
      fd.append('signerId', activeAuthorityId);

      await api.acquireEvidence(fd);
      await onSuccessAcquire();
      setStatusMsg({
        type: 'ok',
        text: `Barang bukti berhasil disegel ke Blok #${nextBlockIndex} dan ditambahkan ke Dashboard serta Registri.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyegel barang bukti',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Acquisition Form */}
      <form onSubmit={handleSubmit} className="xl:col-span-7 bento-card p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-ink">Formulir Akuisisi Barang Bukti</h2>
            <p className="text-xs text-muted mt-0.5">
              Berkas di-hash SHA-256 secara lokal sebelum ditandatangani dan ditambang.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg bg-elevated border border-subtle px-3.5 py-2 text-xs font-bold text-ink hover:border-cobalt"
          >
            <FileCode2 className="w-3.5 h-3.5 text-lime-text" aria-hidden="true" />
            Muat Contoh Kasus Simulasi
          </button>
        </div>

        <label
          htmlFor="evidence-file-input"
          className="rounded-xl border-2 border-dashed border-subtle bg-elevated/60 hover:border-cobalt p-5 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-cobalt text-white flex items-center justify-center shrink-0">
              <FileUp className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-sm font-bold text-ink truncate">
                {selectedFile
                  ? selectedFile.name
                  : sampleText
                  ? `${sampleFileName} (Contoh Simulasi)`
                  : 'Pilih berkas barang bukti dari perangkat'}
              </div>
              <div className="text-xs text-muted mt-0.5">
                {selectedFile
                  ? `${formatBytes(selectedFile.size)} · SHA-256 terhitung lokal`
                  : sampleText
                  ? `${sampleText.length} byte · Siap disegel ke Blok #${nextBlockIndex}`
                  : 'Mendukung log (.log, .csv, .json, .eml), gambar, PDF, atau biner hingga 25 MB'}
              </div>
            </div>
          </div>
          <span className="rounded-lg bg-surface border border-subtle px-4 py-1.5 text-xs font-bold text-ink">
            Pilih Berkas
          </span>
          <input
            id="evidence-file-input"
            type="file"
            className="sr-only"
            onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink" htmlFor="acq-title">
              Nama / Judul Barang Bukti
            </label>
            <input
              id="acq-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Ekstraksi Log Firewall Gateway DMZ"
              required
              className="h-11 rounded-lg px-3.5 text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink" htmlFor="acq-case">
              Nomor Berkas Kasus
            </label>
            <input
              id="acq-case"
              type="text"
              value={caseNumber}
              onChange={(e) => setCaseNumber(e.target.value)}
              placeholder="Contoh: LP/B/045/II/2026/Dittipidsiber"
              required
              className="h-11 rounded-lg px-3.5 text-sm font-mono"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink" htmlFor="acq-cat">
              Kategori Forensik
            </label>
            <select
              id="acq-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-11 rounded-lg px-3.5 text-sm"
            >
              <option>Log Sistem & Jaringan</option>
              <option>Rekaman Video & Telemetri</option>
              <option>Jejak Komunikasi Elektronik</option>
              <option>Image Disk & Memori RAM</option>
              <option>Dokumen Elektronik Kontrak</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink" htmlFor="acq-loc">
              Sumber Perangkat & Lokasi Akuisisi
            </label>
            <input
              id="acq-loc"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Contoh: Router Gateway DMZ, Ruang Server Lantai 2"
              required
              className="h-11 rounded-lg px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-ink" htmlFor="acq-notes">
            Catatan Metode Ekstraksi Forensik
          </label>
          <textarea
            id="acq-notes"
            rows={3}
            value={extractionNotes}
            onChange={(e) => setExtractionNotes(e.target.value)}
            placeholder="Catat penggunaan write-blocker, perangkat lunak ekstraksi, atau rentang waktu akuisisi..."
            required
            className="rounded-lg p-3.5 text-sm"
          />
        </div>

        {statusMsg && (
          <div
            className={`rounded-lg px-4 py-3 text-xs font-semibold border flex items-center gap-2 ${
              statusMsg.type === 'ok'
                ? 'bg-elevated border-subtle text-lime-text'
                : 'bg-danger-bg border-danger text-danger'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-cobalt text-white px-6 py-3 text-sm font-bold hover:opacity-90 disabled:opacity-50"
          >
            {busy
              ? 'Menandatangani ECDSA & Mining PoW...'
              : 'Hitung SHA-256, ECDSA & Mining Blok PoW'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedFile(null);
              setSampleText('');
              setSampleFileName('');
              setLocalSha256('');
              setTitle('');
              setCaseNumber('');
              setLocation('');
              setExtractionNotes('');
              setStatusMsg(null);
            }}
            className="rounded-lg bg-elevated border border-subtle px-5 py-3 text-sm font-semibold text-ink hover:border-cobalt"
          >
            Bersihkan Formulir
          </button>
        </div>
      </form>

      {/* Right 3-Stage Cryptographic Sealing Preview */}
      <div className="xl:col-span-5 bento-card p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-accent-text" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-ink">Alur Penyegelan Kriptografis</h2>
        </div>

        <div className="bento-subcard p-4 space-y-1.5">
          <div className="font-mono text-xs font-bold text-lime-text">
            Tahap 1: Sidik jari berkas (SHA-256 lokal)
          </div>
          <div className="font-mono text-xs break-all text-ink">
            {localSha256 || 'Menunggu berkas diunggah untuk komputasi digest 256-bit...'}
          </div>
        </div>

        <div className="bento-subcard p-4 space-y-1.5">
          <div className="font-mono text-xs font-bold text-lime-text">
            Tahap 2: Tanda tangan digital ECDSA P-256
          </div>
          <div className="text-xs text-ink font-semibold">
            Otoritas penanda tangan: {signer?.name ?? activeAuthorityId} [{activeAuthorityId}]
          </div>
          <div className="font-mono text-[11px] text-muted break-all">
            Sidik kunci publik: {signer?.fingerprint ?? '-'}
          </div>
        </div>

        <div className="rounded-xl bg-cobalt text-white p-5 space-y-2">
          <div className="font-mono text-xs font-bold text-[#CCF352]">
            Tahap 3: Penambangan Proof of Work (prefix {'0'.repeat(difficulty)})
          </div>
          <div className="font-mono text-xs space-y-1">
            <div>Blok Target : #{nextBlockIndex}</div>
            <div className="truncate">Prev Hash   : {lastBlockHash}</div>
            <div>Difficulty  : {difficulty} nol di depan ({'0'.repeat(difficulty)}...)</div>
          </div>
          <p className="text-xs text-white/90 pt-1">
            Server mencari nilai nonce hingga hash blok diawali{' '}
            <span className="font-mono font-bold">{'0'.repeat(difficulty)}</span> lalu menyimpan
            salinan snapshot sah untuk pemulihan apabila berkas diubah.
          </p>
        </div>
      </div>
    </div>
  );
};
