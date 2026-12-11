import type {
  BenchmarkRow,
  ChainValidationReport,
  EvidenceDetailResponse,
  SystemOverview,
  VerifyResponse,
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data;
}

export const api = {
  getOverview(): Promise<SystemOverview> {
    return requestJson<SystemOverview>('/api/overview');
  },

  getEvidenceDetail(code: string): Promise<EvidenceDetailResponse> {
    return requestJson<EvidenceDetailResponse>(`/api/evidence/${encodeURIComponent(code)}`);
  },

  acquireEvidence(formData: FormData): Promise<{ validation: ChainValidationReport }> {
    return requestJson('/api/evidence', {
      method: 'POST',
      body: formData,
    });
  },

  transferCustody(
    code: string,
    payload: { toAuthorityId: string; signerId: string; location: string; notes: string },
  ): Promise<{ validation: ChainValidationReport }> {
    return requestJson(`/api/evidence/${encodeURIComponent(code)}/transfer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  verifyFile(formData: FormData): Promise<VerifyResponse> {
    return requestJson<VerifyResponse>('/api/verify/file', {
      method: 'POST',
      body: formData,
    });
  },

  tamperOffChain(code: string, customContent?: string): Promise<{
    description: string;
    validation: ChainValidationReport;
  }> {
    return requestJson('/api/tamper/file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, customContent }),
    });
  },

  restoreOffChain(code: string): Promise<{ validation: ChainValidationReport }> {
    return requestJson('/api/tamper/file/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
  },

  tamperOnChainBlock(payload: {
    blockIndex: number;
    tamperedSummary?: string;
    tamperedNotes?: string;
  }): Promise<{ validation: ChainValidationReport }> {
    return requestJson('/api/tamper/block', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  simulateAttackerRemine(startIndex: number): Promise<{ validation: ChainValidationReport }> {
    return requestJson('/api/tamper/block/remine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ startIndex }),
    });
  },

  restoreLedgerSnapshot(): Promise<{ validation: ChainValidationReport }> {
    return requestJson('/api/tamper/block/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  },

  setDifficulty(difficulty: number): Promise<{ difficulty: number }> {
    return requestJson('/api/config/difficulty', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ difficulty }),
    });
  },

  runPowBenchmark(): Promise<{ results: BenchmarkRow[] }> {
    return requestJson('/api/benchmark/pow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  },

  resetSystem(): Promise<SystemOverview> {
    return requestJson<SystemOverview>('/api/system/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  },
};
