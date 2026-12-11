import { useCallback, useEffect, useState } from 'react';
import { api } from './lib/api';
import type { PageId, SystemOverview, ThemeMode } from './types';
import { AppShell } from './components/AppShell';
import { ErrorState, LoadingState } from './components/StateCards';
import { DashboardPage } from './pages/DashboardPage';
import { RegistryPage } from './pages/RegistryPage';
import { AcquirePage } from './pages/AcquirePage';
import { BlockchainPage } from './pages/BlockchainPage';
import { TamperLabPage } from './pages/TamperLabPage';
import { VerifyPage } from './pages/VerifyPage';
import { AuthoritiesPage } from './pages/AuthoritiesPage';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('buktirantai_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeAuthorityId, setActiveAuthorityId] = useState('PY-01');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvidenceCode, setSelectedEvidenceCode] = useState<string | null>(null);
  const [selectedBlockIndex, setSelectedBlockIndex] = useState<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('buktirantai_theme', theme);
  }, [theme]);

  const loadOverview = useCallback(async () => {
    try {
      setError(null);
      const data = await api.getOverview();
      setOverview(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke server blockchain BuktiRantai.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  function handleInspectEvidence(code: string) {
    setSelectedEvidenceCode(code);
    setActivePage('registry');
  }

  function handleInspectBlock(index: number) {
    setSelectedBlockIndex(index);
    setActivePage('blockchain');
  }

  if (loading && !overview) {
    return (
      <div className="min-h-screen bg-canvas p-6 flex items-center justify-center">
        <div className="max-w-xl w-full">
          <LoadingState title="Memuat Buku Besar & Memvalidasi Rantai Blok BuktiRantai..." />
        </div>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="min-h-screen bg-canvas p-6 flex items-center justify-center">
        <div className="max-w-xl w-full">
          <ErrorState
            title="Gagal terhubung ke node buku besar PoW lokal"
            message={`${error} Pastikan backend server aktif pada port 4000 lalu ulangi pemeriksaan.`}
            onRetry={() => {
              setLoading(true);
              void loadOverview();
            }}
          />
        </div>
      </div>
    );
  }

  if (!overview) return null;

  const lastBlock = overview.blocks[overview.blocks.length - 1];

  return (
    <AppShell
      activePage={activePage}
      onNavigate={setActivePage}
      theme={theme}
      onToggleTheme={setTheme}
      authorities={overview.authorities}
      activeAuthorityId={activeAuthorityId}
      onChangeAuthority={setActiveAuthorityId}
      systemHealthy={overview.validation.systemHealthy}
      tamperedCount={overview.validation.tamperedEvidences}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          overview={overview}
          searchQuery={searchQuery}
          onNavigate={setActivePage}
          onInspectEvidence={handleInspectEvidence}
          onInspectBlock={handleInspectBlock}
          onRefresh={loadOverview}
        />
      )}

      {activePage === 'registry' && (
        <RegistryPage
          overview={overview}
          selectedCode={selectedEvidenceCode}
          onSelectCode={setSelectedEvidenceCode}
          activeAuthorityId={activeAuthorityId}
          searchQuery={searchQuery}
          onRefresh={loadOverview}
        />
      )}

      {activePage === 'acquire' && (
        <AcquirePage
          activeAuthorityId={activeAuthorityId}
          authorities={overview.authorities}
          difficulty={overview.config.difficulty}
          nextBlockIndex={overview.blocks.length}
          lastBlockHash={lastBlock?.hash ?? '0'.repeat(64)}
          onSuccessAcquire={loadOverview}
        />
      )}

      {activePage === 'blockchain' && (
        <BlockchainPage
          overview={overview}
          selectedBlockIndex={selectedBlockIndex}
          onSelectBlock={setSelectedBlockIndex}
          onRefresh={loadOverview}
        />
      )}

      {activePage === 'tamper' && (
        <TamperLabPage overview={overview} onRefresh={loadOverview} />
      )}

      {activePage === 'verify' && <VerifyPage evidences={overview.evidences} />}

      {activePage === 'authorities' && (
        <AuthoritiesPage
          overview={overview}
          activeAuthorityId={activeAuthorityId}
          onChangeAuthority={setActiveAuthorityId}
          onRefresh={loadOverview}
        />
      )}
    </AppShell>
  );
}

export default App;
