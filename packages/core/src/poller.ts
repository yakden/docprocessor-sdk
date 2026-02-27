import { AbortError, ApiError, NetworkError } from './errors.js';
import type { ProcessingResult, ProgressEvent } from './types.js';

export interface PollerOptions {
  baseUrl: string;
  apiKey?: string;
  sessionId: string;
  onProgress?: (event: ProgressEvent) => void;
  signal?: AbortSignal;
  /** Polling interval in ms (default: 2000) */
  interval?: number;
}

/**
 * HTTP polling fallback for environments where WebSocket is unavailable.
 * Polls GET /queue/status/{session_id} until complete or error.
 */
export async function pollUntilComplete(options: PollerOptions): Promise<ProcessingResult> {
  const { baseUrl, apiKey, sessionId, onProgress, signal, interval = 2000 } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  while (true) {
    if (signal?.aborted) throw new AbortError();

    let data: Record<string, unknown>;
    try {
      const resp = await fetch(`${baseUrl}/queue/status/${sessionId}`, {
        headers,
        signal,
      });

      if (!resp.ok) {
        throw new ApiError(`Status check failed (${resp.status})`, resp.status);
      }

      data = await resp.json() as Record<string, unknown>;
    } catch (err) {
      if (err instanceof AbortError || (err instanceof DOMException && err.name === 'AbortError')) {
        throw new AbortError();
      }
      if (err instanceof ApiError) throw err;
      throw new NetworkError('Failed to poll status', err);
    }

    const phase = data.phase as string | undefined;

    if (phase === 'uploading') {
      onProgress?.({
        phase: 'uploading',
        bytesReceived: (data.bytes_received as number) ?? 0,
        totalBytes: (data.total_bytes as number) ?? 0,
        progressPercent: (data.progress_percent as number) ?? 0,
        speedBps: (data.speed_bps as number) ?? 0,
        etaSeconds: (data.eta_seconds as number) ?? 0,
      });
    } else if (phase === 'queued') {
      onProgress?.({
        phase: 'queued',
        position: (data.position as number) ?? 0,
        estimatedWaitSeconds: (data.estimated_wait_seconds as number) ?? 0,
        totalInQueue: (data.total_in_queue as number) ?? 0,
        progressPercent: 0,
      });
    } else if (phase === 'processing') {
      onProgress?.({
        phase: 'processing',
        stage: (data.stage as string) ?? '',
        progressPercent: (data.progress_percent as number) ?? 0,
      });
    } else if (phase === 'complete') {
      const result = data.result as ProcessingResult;
      onProgress?.({
        phase: 'complete',
        result,
        processingTimeSeconds: (data.processing_time_seconds as number) ?? 0,
        progressPercent: 100,
      });
      return result;
    } else if (phase === 'error') {
      onProgress?.({
        phase: 'error',
        detail: (data.detail as string) ?? 'Unknown error',
        code: data.code as string | undefined,
        progressPercent: 0,
      });
      throw new ApiError((data.detail as string) ?? 'Processing error', 500);
    }

    // Wait before next poll
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, interval);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new AbortError());
      }, { once: true });
    });
  }
}
