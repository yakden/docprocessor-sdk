import { useState, useCallback, useRef } from 'react';
import type { ProcessingConfig, ProcessingResult, ProgressEvent } from '@docprocessor/core';
import { useDocProcessorContext } from '../context.js';

export type UploadStatus =
  | 'idle'
  | 'hashing'
  | 'checking_cache'
  | 'uploading'
  | 'queued'
  | 'processing'
  | 'complete'
  | 'error';

export interface UseUploadResult {
  status: UploadStatus;
  progress: ProgressEvent | null;
  result: ProcessingResult | null;
  error: Error | null;
  upload: (file: File, config?: ProcessingConfig) => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

/**
 * Full upload flow hook: hash → cache check → upload → WS progress → result.
 * Must be used within <DocProcessorProvider>.
 */
export function useUpload(): UseUploadResult {
  const { client } = useDocProcessorContext();
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const upload = useCallback(async (file: File, config?: ProcessingConfig) => {
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('hashing');
    setProgress(null);
    setResult(null);
    setError(null);

    try {
      const processingResult = await client.processFile(file, {
        config,
        signal: controller.signal,
        onProgress: (p) => {
          setProgress(p);
          // Map progress phase to status
          if (p.phase === 'hashing') setStatus('hashing');
          else if (p.phase === 'checking_cache') setStatus('checking_cache');
          else if (p.phase === 'uploading') setStatus('uploading');
          else if (p.phase === 'queued') setStatus('queued');
          else if (p.phase === 'processing') setStatus('processing');
          else if (p.phase === 'complete') setStatus('complete');
          else if (p.phase === 'error') setStatus('error');
        },
      });

      setResult(processingResult);
      setStatus('complete');
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err : new Error(String(err)));
        setStatus('error');
      }
    }
  }, [client]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setStatus('idle');
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setStatus('idle');
    setProgress(null);
    setResult(null);
    setError(null);
  }, []);

  return { status, progress, result, error, upload, cancel, reset };
}
