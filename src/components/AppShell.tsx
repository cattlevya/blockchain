import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  FolderLock,
  FilePlus2,
  Blocks,
  ShieldAlert,
  FileCheck2,
  KeyRound,
  Sun,
  Moon,
  Search,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type { PageId, PublicAuthority, ThemeMode } from '../types';

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode) => void;
  authorities: PublicAuthority[];
  activeAuthorityId: string;
  onChangeAuthority: (id: string) => void;
  systemHealthy: boolean;
  tamperedCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  children: React.ReactNode;
}

interface NavGroup {
  groupLabel: string;
  items: Array<{
    id: PageId;
    label: string;
    shortLabel: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Operasional Bukti',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard Komando',
        shortLabel: 'Komando',
        subtitle: 'Status integritas berkas fisik, tautan rantai PoW, dan antrean bukti digital.',
        icon: LayoutDashboard,
      },
      {
        id: 'registry',
        label: 'Registri & Custody',
        shortLabel: 'Registri',
        subtitle: 'Inspeksi berkas, jejak perpindahan tangan, serah-terima, dan berita acara.',
        icon: FolderLock,
      },
      {
        id: 'acquire',
        label: 'Akuisisi Bukti PoW',
        shortLabel: 'Akuisisi',
        subtitle: 'Hitung hash SHA-256 lokal, tanda tangani ECDSA P-256, dan segel ke blok baru.',
        icon: FilePlus2,
      },
    ],
  },
  {
    groupLabel: 'Audit & Keamanan',
    items: [
      {
        id: 'blockchain',
        label: 'Explorer Blok PoW',
        shortLabel: 'Blok PoW',
        subtitle: 'Periksa isi header, previousHash, nonce PoW, dan tanda tangan tiap blok.',
        icon: Blocks,
      },
      {
        id: 'tamper',
        label: 'Lab Deteksi Manipulasi',
        shortLabel: 'Tamper',
        subtitle: 'Uji perubahan 1 byte off-chain dan simulasi manipulasi blok on-chain.',
        icon: ShieldAlert,
      },
      {
        id: 'verify',
        label: 'Verifikasi Independen',
        shortLabel: 'Verifikasi',
        subtitle: 'Cocokkan berkas atau hash SHA-256 secara independen untuk keperluan audit/sidang.',
        icon: FileCheck2,
      },
    ],
  },
  {
    groupLabel: 'Tata Kelola Node',
    items: [
      {
        id: 'authorities',
        label: 'Otoritas & Kunci ECDSA',
        shortLabel: 'Otoritas',
        subtitle: 'Kelola peran node, kunci publik PEM, difficulty PoW, benchmark, dan log audit.',
        icon: KeyRound,
      },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  theme,
  onToggleTheme,
  authorities,
  activeAuthorityId,
  onChangeAuthority,
  systemHealthy,
  tamperedCount,
  searchQuery,
  onSearchChange,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerCloseRef = useRef<HTMLButtonElement | null>(null);

  const currentAuth = authorities.find((a) => a.id === activeAuthorityId) ?? authorities[0];
  const activeMeta = ALL_NAV_ITEMS.find((i) => i.id === activePage) ?? ALL_NAV_ITEMS[0];

  useEffect(() => {
    if (!mobileMenuOpen) return;
    mobileDrawerCloseRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileMenuTriggerRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  function closeMobileDrawer() {
    setMobileMenuOpen(false);
    mobileMenuTriggerRef.current?.focus();
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Collapsible Desktop Workstation Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col justify-between shrink-0 bg-surface border-r border-subtle sticky top-0 h-screen transition-[width] duration-150 ${
          sidebarCollapsed ? 'w-20 px-2.5 py-5' : 'w-64 px-4 py-5'
        }`}
        aria-label="Navigasi utama desktop"
      >
        <div className="flex flex-col gap-5 min-w-0">
          <div
            className={`flex items-center gap-2.5 ${
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2.5 text-left min-w-0 rounded-lg p-1 hover:bg-elevated"
              title="BuktiRantai: Kembali ke Dashboard Komando"
            >
              <span className="w-9 h-9 rounded-lg bg-cobalt text-white font-mono text-xs font-extrabold flex items-center justify-center shrink-0">
                BR
              </span>
              {!sidebarCollapsed && (
                <span className="min-w-0">
                  <span className="block font-extrabold text-sm text-ink truncate">
                    BuktiRantai
                  </span>
                  <span className="block text-[11px] font-mono text-muted truncate">
                    Chain of Custody PoW
                  </span>
                </span>
              )}
            </button>

            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-expanded="true"
                aria-label="Ciutkan sidebar navigasi"
                title="Ciutkan sidebar"
                className="w-8 h-8 rounded-lg bg-elevated border border-subtle flex items-center justify-center text-muted hover:text-ink"
              >
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-expanded="false"
              aria-label="Bentangkan sidebar navigasi"
              title="Bentangkan sidebar"
              className="mx-auto w-10 h-10 rounded-lg bg-elevated border border-subtle flex items-center justify-center text-muted hover:text-ink"
            >
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <nav className="flex flex-col gap-4" aria-label="Menu halaman BuktiRantai">
            {NAV_GROUPS.map((group) => (
              <div key={group.groupLabel} className="flex flex-col gap-1">
                {!sidebarCollapsed && (
                  <div className="px-2.5 pb-1 text-[11px] font-semibold text-muted">
                    {group.groupLabel}
                  </div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  const isAlertItem = item.id === 'tamper' && !systemHealthy;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={`min-h-[42px] rounded-lg flex items-center gap-3 transition-colors border ${
                        sidebarCollapsed ? 'justify-center px-2' : 'px-3'
                      } ${
                        isActive
                          ? 'bg-elevated border-cobalt border-l-4 text-ink font-bold'
                          : isAlertItem
                          ? 'bg-danger-bg border-danger text-danger font-semibold'
                          : 'bg-transparent border-transparent text-muted hover:bg-elevated hover:text-ink font-medium'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive
                            ? 'text-accent-text'
                            : isAlertItem
                            ? 'text-danger'
                            : 'text-current'
                        }`}
                        aria-hidden="true"
                      />
                      {!sidebarCollapsed && (
                        <span className="text-xs truncate">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Active Authority Footer Marker */}
        <button
          type="button"
          onClick={() => onNavigate('authorities')}
          title={
            currentAuth
              ? `Otoritas Aktif: ${currentAuth.name} [${currentAuth.id}]`
              : 'Otoritas ECDSA'
          }
          className={`rounded-lg bg-elevated border border-subtle p-2.5 flex items-center gap-2.5 text-left hover:border-cobalt ${
            sidebarCollapsed ? 'justify-center' : ''
          }`}
        >
          <span className="w-8 h-8 rounded-md bg-cobalt text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
            {currentAuth?.code ?? 'PY'}
          </span>
          {!sidebarCollapsed && (
            <span className="min-w-0">
              <span className="block text-xs font-bold text-ink truncate">
                {currentAuth?.name ?? 'Otoritas'}
              </span>
              <span className="block text-[11px] font-mono text-muted truncate">
                ID: {currentAuth?.id ?? 'PY-01'}
              </span>
            </span>
          )}
        </button>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-10">
        {/* Global Control Bar */}
        <header className="no-print sticky top-0 z-30 bg-canvas border-b border-subtle px-4 sm:px-6 lg:px-8 py-3">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                ref={mobileMenuTriggerRef}
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden w-11 h-11 rounded-lg bg-surface border border-subtle flex items-center justify-center text-ink"
                aria-label="Buka menu navigasi lengkap"
                aria-expanded={mobileMenuOpen}
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="lg:hidden font-extrabold text-sm text-ink">BuktiRantai</span>
                  {systemHealthy ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-surface border border-subtle px-2.5 py-1 text-xs font-semibold text-lime-text">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Rantai & Berkas Sah
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('tamper')}
                      className="inline-flex items-center gap-1.5 rounded-md bg-danger-bg border border-danger px-2.5 py-1 text-xs font-bold text-danger"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      Anomali Terdeteksi ({tamperedCount > 0 ? `${tamperedCount} Berkas` : 'Blok'})
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick Authority Role Switcher */}
              <div className="flex items-center gap-1.5">
                <label className="sr-only" htmlFor="authority-select">
                  Pilih Otoritas Penanda Tangan Aktif
                </label>
                <select
                  id="authority-select"
                  value={activeAuthorityId}
                  onChange={(e) => onChangeAuthority(e.target.value)}
                  className="h-10 rounded-lg px-3 text-xs font-semibold bg-surface border border-subtle text-ink"
                >
                  {authorities.map((auth) => (
                    <option key={auth.id} value={auth.id}>
                      [{auth.id}] {auth.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Search */}
              <div className="hidden md:flex items-center gap-2 h-10 rounded-lg bg-surface border border-subtle px-3">
                <Search className="w-4 h-4 text-muted" aria-hidden="true" />
                <input
                  id="global-search"
                  name="globalSearch"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    if (activePage !== 'dashboard' && activePage !== 'registry') {
                      onNavigate('registry');
                    }
                  }}
                  placeholder="Cari kode BB-2026..."
                  aria-label="Cari kode barang bukti atau kasus"
                  className="bg-transparent border-0 text-xs text-ink placeholder:text-muted focus:outline-none w-40"
                />
              </div>

              {/* Dark / Light Mode Toggle */}
              <div
                className="inline-flex items-center rounded-lg bg-surface border border-subtle p-1"
                role="group"
                aria-label="Pilih tema tampilan"
              >
                <button
                  type="button"
                  onClick={() => onToggleTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    theme === 'dark' ? 'bg-lime text-lime-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => onToggleTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    theme === 'light' ? 'bg-lime text-lime-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  Light
                </button>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('acquire')}
                className="hidden sm:inline-flex items-center h-10 rounded-lg bg-cobalt text-white px-4 text-xs font-bold hover:opacity-90 transition-opacity"
              >
                Akuisisi Bukti Baru
              </button>
            </div>
          </div>
        </header>

        {/* Active Page Canvas with Semantic H1 */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-[1440px] mx-auto flex flex-col gap-5">
            <div className="no-print">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
                {activeMeta.label}
              </h1>
              <p className="text-xs sm:text-sm text-muted mt-0.5">{activeMeta.subtitle}</p>
            </div>
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-subtle px-1.5 py-2 flex items-center justify-between gap-1"
        aria-label="Navigasi seluler utama"
      >
        {(['dashboard', 'registry', 'acquire', 'tamper', 'verify'] as PageId[]).map((pid) => {
          const item = ALL_NAV_ITEMS.find((i) => i.id === pid)!;
          const isActive = activePage === pid;
          return (
            <button
              key={pid}
              type="button"
              onClick={() => onNavigate(pid)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] flex-1 px-1.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-lime text-lime-ink'
                  : pid === 'tamper' && !systemHealthy
                  ? 'text-danger'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </nav>

      {/* Mobile Drawer for all 7 Pages */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex justify-start lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Semua halaman BuktiRantai"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMobileDrawer();
          }}
        >
          <div className="w-72 bg-surface border-r border-subtle h-full p-5 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-lg text-ink">BuktiRantai</span>
                <button
                  ref={mobileDrawerCloseRef}
                  type="button"
                  onClick={closeMobileDrawer}
                  className="w-10 h-10 rounded-lg bg-elevated flex items-center justify-center text-ink"
                  aria-label="Tutup menu navigasi"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex flex-col gap-3">
                {NAV_GROUPS.map((group) => (
                  <div key={group.groupLabel} className="flex flex-col gap-1">
                    <div className="px-2 text-[11px] font-semibold text-muted">
                      {group.groupLabel}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onNavigate(item.id);
                            closeMobileDrawer();
                          }}
                          className={`min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold ${
                            active ? 'bg-lime text-lime-ink' : 'text-ink hover:bg-elevated'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div className="text-xs text-muted pt-4 border-t border-subtle">
              Chain of Custody Forensik Digital · SHA-256, ECDSA P-256 & PoW
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
