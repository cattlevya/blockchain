export type ThemeMode = 'dark' | 'light';

export type PageId =
  | 'dashboard'
  | 'registry'
  | 'acquire'
  | 'blockchain'
  | 'tamper'
  | 'verify'
  | 'authorities';

export type BlockEventType = 'GENESIS' | 'ACQUIRE' | 'TRANSFER';

export interface PublicAuthority {
  id: string;
  code: string;
  name: string;
  role: string;
  badgeColor: string;
  publicKeyPem: string;
  fingerprint: string;
  createdAt: string;
}

export interface EvidenceRecord {
  code: string;
  caseNumber: string;
  title: string;
  category: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  sha256: string;
  location: string;
  extractionNotes: string;
  acquiredBy: string;
  currentCustodian: string;
  acquiredAt: string;
  blockIndex: number;
}

export interface BlockPayload {
  summary: string;
  caseNumber?: string;
  fileName?: string;
  fileSha256?: string;
  fileSize?: number;
  fromAuthority?: string;
  toAuthority?: string;
  location?: string;
  notes?: string;
  tamperedNote?: string;
}

export interface Block {
  index: number;
  timestamp: string;
  eventType: BlockEventType;
  evidenceCode: string;
  payload: BlockPayload;
  signerId: string;
  signature: string;
  previousHash: string;
  difficulty: number;
  nonce: number;
  miningDurationMs: number;
  hash: string;
}

export interface HexDiffCell {
  index: number;
  expected: string;
  actual: string;
  changed: boolean;
}

export interface AvalancheDiff {
  expectedHash: string;
  actualHash: string;
  changedHexCount: number;
  totalHex: number;
  changedBitCount: number;
  totalBits: number;
  avalanchePercent: number;
  cells: HexDiffCell[];
}

export interface BlockValidation {
  index: number;
  eventType: BlockEventType;
  evidenceCode: string;
  storedHash: string;
  recomputedHash: string;
  hashValid: boolean;
  powValid: boolean;
  prevHashValid: boolean;
  cascadeBroken: boolean;
  signatureValid: boolean;
  fileValid: boolean;
  overallValid: boolean;
  reasons: string[];
}

export interface FileIntegrityReport {
  code: string;
  title: string;
  fileName: string;
  caseNumber: string;
  currentCustodian: string;
  expectedSha256: string;
  actualSha256: string | null;
  fileMissing: boolean;
  intact: boolean;
  avalanche: AvalancheDiff | null;
  liveFileSize: number;
}

export interface ChainValidationReport {
  chainValid: boolean;
  allFilesIntact: boolean;
  systemHealthy: boolean;
  totalBlocks: number;
  validBlocks: number;
  brokenBlocks: number[];
  firstBrokenBlockIndex: number | null;
  totalEvidences: number;
  intactEvidences: number;
  tamperedEvidences: number;
  integrityPercent: number;
  blockValidations: BlockValidation[];
  fileReports: FileIntegrityReport[];
  checkedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
  action: string;
  actorId: string;
  target: string;
  detail: string;
}

export interface SystemOverview {
  validation: ChainValidationReport;
  evidences: EvidenceRecord[];
  blocks: Block[];
  authorities: PublicAuthority[];
  config: { difficulty: number };
  auditLogs: AuditLogEntry[];
}

export interface EvidenceDetailResponse {
  evidence: EvidenceRecord;
  fileReport: FileIntegrityReport | null;
  timeline: Array<{
    block: Block;
    validation: BlockValidation | null;
  }>;
  previewText: string;
  authorities: PublicAuthority[];
}

export interface VerifyResponse {
  matched: boolean;
  computedHash: string;
  evidence: EvidenceRecord | null;
  chainHealthyForEvidence: boolean;
  timeline: Array<{
    block: Block;
    validation: BlockValidation | null;
  }>;
  avalanche: AvalancheDiff | null;
}

export interface BenchmarkRow {
  difficulty: number;
  prefix: string;
  nonce: number;
  durationMs: number;
  hash: string;
}
