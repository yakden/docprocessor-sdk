export { DocProcessorClient } from './client.js';
export { computeFileHash } from './hasher.js';
export { uploadFile } from './uploader.js';
export { connectWebSocket } from './ws-manager.js';
export { pollUntilComplete } from './poller.js';

export {
  DocProcessorError,
  NetworkError,
  ApiError,
  AuthError,
  RateLimitError,
  ValidationError,
  AbortError,
  WebSocketError,
  SessionError,
} from './errors.js';

export type {
  ClientConfig,
  ProcessingConfig,
  ProcessFileOptions,
  HashCheckRequest,
  HashCheckResponse,
  CacheSummary,
  UploadStats,
  ColumnDescription,
  TableResult,
  ProcessingResult,
  QueueInfo,
  TaskAccepted,
  TaskStatus,
  BatchFileResult,
  BatchResponse,
  ProgressPhase,
  BaseProgress,
  HashingProgress,
  CheckingCacheProgress,
  UploadingProgress,
  QueuedProgress,
  ProcessingProgress,
  CompleteProgress,
  ErrorProgress,
  ProgressEvent,
  WsMessage,
} from './types.js';

export type { HashProgress } from './hasher.js';
export type { UploadProgress, UploadOptions } from './uploader.js';
