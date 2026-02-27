// ─── Client Configuration ────────────────────────────────────────────────────

export interface ClientConfig {
  /** Base URL of the DocProcessor gateway (e.g. "https://f.monmyip.io/api") */
  baseUrl: string;
  /** API key for authentication (dp_live_... or dp_test_...) */
  apiKey?: string;
  /** Default processing config applied to all requests */
  defaultConfig?: ProcessingConfig;
  /** Request timeout in ms (default: 120_000) */
  timeout?: number;
}

// ─── Processing ──────────────────────────────────────────────────────────────

export interface ProcessingConfig {
  allowedFileTypes?: string[];
  extractTargets?: Array<'text' | 'tables' | 'metadata'>;
  maxTextLength?: number;
  maxTableRows?: number;
}

export interface ProcessFileOptions {
  config?: ProcessingConfig;
  onProgress?: (progress: ProgressEvent) => void;
  signal?: AbortSignal;
}

// ─── Hash Check ──────────────────────────────────────────────────────────────

export interface HashCheckRequest {
  fileHash: string;
  fileName?: string;
}

export interface CacheSummary {
  documentType?: string;
  totalTables: number;
  totalRows: number;
  totalSheets: number;
  totalTextLength: number;
  s3Key?: string;
}

export interface UploadStats {
  firstUploadedAt?: string;
  accessCount: number;
  fromCache: boolean;
}

export interface HashCheckResponse {
  found: boolean;
  result?: Record<string, unknown>;
  stats?: UploadStats;
  summary?: CacheSummary;
}

// ─── Processing Result ───────────────────────────────────────────────────────

export interface ColumnDescription {
  column: string;
  description: string;
  type: 'text' | 'numeric' | 'date' | 'currency' | 'code' | 'email' | 'unknown';
}

export interface TableResult {
  source?: string;
  data: Array<Record<string, unknown>>;
  columns: string[];
  columnDescriptions: Record<string, ColumnDescription>;
  sequence?: string[];
  truncated: boolean;
  totalRows?: number;
}

export interface ProcessingResult {
  type: string;
  hash: string;
  fromCache: boolean;
  text: string[];
  totalTextLength?: number;
  tables: TableResult[];
  totalTableRows?: number;
  metadata: Record<string, unknown>;
  s3Key?: string;
  s3Url?: string;
  errors: string[];
  uploadStats?: UploadStats;
}

// ─── Queue / Task ────────────────────────────────────────────────────────────

export interface QueueInfo {
  taskId: string;
  queuePosition: number;
  estimatedWaitSeconds?: number;
  totalInQueue: number;
}

export interface TaskAccepted {
  taskId: string;
  status: string;
  message: string;
  queueInfo?: QueueInfo;
}

export interface TaskStatus {
  taskId: string;
  status: string;
  result?: ProcessingResult;
  error?: string;
  queueInfo?: QueueInfo;
}

export interface BatchFileResult {
  fileName: string;
  status: 'accepted' | 'cached' | 'completed' | 'error';
  taskId?: string;
  result?: ProcessingResult;
  error?: string;
  queueInfo?: QueueInfo;
}

export interface BatchResponse {
  totalFiles: number;
  results: BatchFileResult[];
}

// ─── Progress Events ─────────────────────────────────────────────────────────

export type ProgressPhase =
  | 'hashing'
  | 'checking_cache'
  | 'uploading'
  | 'queued'
  | 'processing'
  | 'complete'
  | 'error';

export interface BaseProgress {
  phase: ProgressPhase;
  progressPercent: number;
}

export interface HashingProgress extends BaseProgress {
  phase: 'hashing';
}

export interface CheckingCacheProgress extends BaseProgress {
  phase: 'checking_cache';
}

export interface UploadingProgress extends BaseProgress {
  phase: 'uploading';
  bytesReceived: number;
  totalBytes: number;
  speedBps: number;
  etaSeconds: number;
}

export interface QueuedProgress extends BaseProgress {
  phase: 'queued';
  position: number;
  estimatedWaitSeconds: number;
  totalInQueue: number;
}

export interface ProcessingProgress extends BaseProgress {
  phase: 'processing';
  stage: string;
}

export interface CompleteProgress extends BaseProgress {
  phase: 'complete';
  result: ProcessingResult;
  processingTimeSeconds: number;
}

export interface ErrorProgress extends BaseProgress {
  phase: 'error';
  detail: string;
  code?: string;
}

export type ProgressEvent =
  | HashingProgress
  | CheckingCacheProgress
  | UploadingProgress
  | QueuedProgress
  | ProcessingProgress
  | CompleteProgress
  | ErrorProgress;

// ─── WebSocket Messages (raw from server) ────────────────────────────────────

export interface WsUploadingMessage {
  phase: 'uploading';
  bytes_received: number;
  total_bytes: number;
  progress_percent: number;
  speed_bps: number;
  eta_seconds: number;
}

export interface WsQueuedMessage {
  phase: 'queued';
  position: number;
  estimated_wait_seconds: number;
  total_in_queue: number;
}

export interface WsProcessingMessage {
  phase: 'processing';
  stage: string;
  progress_percent: number;
}

export interface WsCompleteMessage {
  phase: 'complete';
  result: Record<string, unknown>;
  processing_time_seconds: number;
}

export interface WsErrorMessage {
  phase: 'error';
  detail: string;
  code?: string;
}

export interface WsHeartbeatMessage {
  phase: 'heartbeat';
}

export type WsMessage =
  | WsUploadingMessage
  | WsQueuedMessage
  | WsProcessingMessage
  | WsCompleteMessage
  | WsErrorMessage
  | WsHeartbeatMessage;
