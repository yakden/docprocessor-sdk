import { AbortError, WebSocketError } from './errors.js';
import type { ProcessingResult, ProgressEvent, WsMessage } from './types.js';

export interface WsManagerOptions {
  baseUrl: string;
  sessionId: string;
  onProgress?: (event: ProgressEvent) => void;
  signal?: AbortSignal;
  /** Max reconnect attempts before falling back to polling (default: 3) */
  maxReconnects?: number;
}

const INITIAL_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 5000;

/**
 * Manages a WebSocket connection to the queue progress endpoint.
 * Reconnects with exponential backoff, emits typed ProgressEvents.
 *
 * Returns a Promise that resolves with the ProcessingResult on completion,
 * or rejects on error/timeout.
 */
export function connectWebSocket(options: WsManagerOptions): Promise<ProcessingResult> {
  const {
    baseUrl,
    sessionId,
    onProgress,
    signal,
    maxReconnects = 3,
  } = options;

  // Convert http(s):// to ws(s)://
  const wsBase = baseUrl.replace(/^http/, 'ws');
  const wsUrl = `${wsBase}/ws/queue/${sessionId}`;

  let reconnectCount = 0;

  return new Promise<ProcessingResult>((resolve, reject) => {
    let settled = false;

    function settle(fn: () => void) {
      if (!settled) {
        settled = true;
        fn();
      }
    }

    if (signal?.aborted) {
      reject(new AbortError());
      return;
    }

    function connect() {
      if (signal?.aborted) {
        settle(() => reject(new AbortError()));
        return;
      }

      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch (err) {
        settle(() => reject(new WebSocketError(`Failed to connect: ${err}`)));
        return;
      }

      const abortHandler = () => {
        ws.close();
        settle(() => reject(new AbortError()));
      };
      signal?.addEventListener('abort', abortHandler, { once: true });

      ws.onopen = () => {
        reconnectCount = 0; // Reset on successful connection
      };

      ws.onmessage = (event) => {
        let msg: WsMessage;
        try {
          msg = JSON.parse(event.data as string) as WsMessage;
        } catch {
          return; // Ignore malformed messages
        }

        switch (msg.phase) {
          case 'uploading':
            onProgress?.({
              phase: 'uploading',
              bytesReceived: msg.bytes_received,
              totalBytes: msg.total_bytes,
              progressPercent: msg.progress_percent,
              speedBps: msg.speed_bps,
              etaSeconds: msg.eta_seconds,
            });
            break;

          case 'queued':
            onProgress?.({
              phase: 'queued',
              position: msg.position,
              estimatedWaitSeconds: msg.estimated_wait_seconds,
              totalInQueue: msg.total_in_queue,
              progressPercent: 0,
            });
            break;

          case 'processing':
            onProgress?.({
              phase: 'processing',
              stage: msg.stage,
              progressPercent: msg.progress_percent,
            });
            break;

          case 'complete': {
            const result = parseResult(msg.result);
            onProgress?.({
              phase: 'complete',
              result,
              processingTimeSeconds: msg.processing_time_seconds,
              progressPercent: 100,
            });
            ws.close();
            settle(() => resolve(result));
            break;
          }

          case 'error':
            onProgress?.({
              phase: 'error',
              detail: msg.detail,
              code: msg.code,
              progressPercent: 0,
            });
            ws.close();
            settle(() => reject(new WebSocketError(msg.detail)));
            break;

          case 'heartbeat':
            // Keep-alive, no action needed
            break;
        }
      };

      ws.onerror = () => {
        // onerror is always followed by onclose
      };

      ws.onclose = (event) => {
        signal?.removeEventListener('abort', abortHandler);

        if (settled) return;

        // Abnormal close — try to reconnect
        if (event.code !== 1000 && reconnectCount < maxReconnects) {
          reconnectCount++;
          const backoff = Math.min(INITIAL_BACKOFF_MS * 2 ** (reconnectCount - 1), MAX_BACKOFF_MS);
          setTimeout(connect, backoff);
        } else if (!settled) {
          settle(() => reject(new WebSocketError(
            `WebSocket closed (code: ${event.code}, reason: ${event.reason || 'unknown'})`,
          )));
        }
      };
    }

    connect();
  });
}

/** Map snake_case server result to camelCase ProcessingResult. */
function parseResult(raw: Record<string, unknown>): ProcessingResult {
  return {
    type: (raw.type as string) ?? '',
    hash: (raw.hash as string) ?? '',
    fromCache: (raw.from_cache as boolean) ?? false,
    text: (raw.text as string[]) ?? [],
    totalTextLength: raw.total_text_length as number | undefined,
    tables: ((raw.tables as unknown[]) ?? []).map(parseTable),
    totalTableRows: raw.total_table_rows as number | undefined,
    metadata: (raw.metadata as Record<string, unknown>) ?? {},
    s3Key: raw.s3_key as string | undefined,
    s3Url: raw.s3_url as string | undefined,
    errors: (raw.errors as string[]) ?? [],
    uploadStats: raw.upload_stats
      ? {
          firstUploadedAt: (raw.upload_stats as Record<string, unknown>).first_uploaded_at as string | undefined,
          accessCount: ((raw.upload_stats as Record<string, unknown>).access_count as number) ?? 0,
          fromCache: ((raw.upload_stats as Record<string, unknown>).from_cache as boolean) ?? false,
        }
      : undefined,
  };
}

function parseTable(raw: unknown): ProcessingResult['tables'][number] {
  const t = raw as Record<string, unknown>;
  return {
    source: t.source as string | undefined,
    data: (t.data as Array<Record<string, unknown>>) ?? [],
    columns: (t.columns as string[]) ?? [],
    columnDescriptions: (t.column_descriptions as Record<string, ProcessingResult['tables'][number]['columnDescriptions'][string]>) ?? {},
    sequence: t.sequence as string[] | undefined,
    truncated: (t.truncated as boolean) ?? false,
    totalRows: t.total_rows as number | undefined,
  };
}
