// Provider
export { DocProcessorProvider, type DocProcessorProviderProps } from './context.js';

// Hooks
export { useDocProcessor } from './hooks/useDocProcessor.js';
export { useFileHash, type UseFileHashResult } from './hooks/useFileHash.js';
export { useUpload, type UseUploadResult, type UploadStatus } from './hooks/useUpload.js';
export { useProgress, type UseProgressResult } from './hooks/useProgress.js';

// Components
export { FileUpload, type FileUploadProps, type FileUploadRenderState } from './components/FileUpload.js';
export { ProgressTracker, type ProgressTrackerProps, type ProgressTrackerRenderState } from './components/ProgressTracker.js';
export { ResultView, type ResultViewProps, type ResultViewRenderState } from './components/ResultView.js';

// Re-export core types for convenience
export type {
  ClientConfig,
  ProcessingConfig,
  ProcessingResult,
  ProgressEvent,
  ProgressPhase,
  TableResult,
} from '@docprocessor/core';
