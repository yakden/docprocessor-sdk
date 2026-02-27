import { ApiError, AuthError, NetworkError, RateLimitError, AbortError } from './errors.js';
import { computeFileHash } from './hasher.js';
import { pollUntilComplete } from './poller.js';
import { connectWebSocket } from './ws-manager.js';
import { uploadFile } from './uploader.js';
import type {
  ClientConfig,
  HashCheckResponse,
  ProcessFileOptions,
  ProcessingConfig,
  ProcessingResult,
  ProgressEvent,
} from './types.js';

export class DocProcessorClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly defaultConfig?: ProcessingConfig;
  private readonly timeout: number;

  constructor(config: ClientConfig) {
    // Strip trailing slash
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    this.defaultConfig = config.defaultConfig;
    this.timeout = config.timeout ?? 120_000;
  }

  // ── Full processing flow ───────────────────────────────────────────────

  /**
   * Complete file processing flow:
   * 1. Compute SHA-256 hash (with progress)
   * 2. Check cache by hash
   * 3. If cache miss → two-step upload → WebSocket progress → result
   */
  async processFile(
    file: File,
    options?: ProcessFileOptions,
  ): Promise<ProcessingResult> {
    const { config, onProgress, signal } = options ?? {};
    const mergedConfig = this.mergeConfig(config);

    // Step 1: Hash
    onProgress?.({ phase: 'hashing', progressPercent: 0 });
    const hash = await computeFileHash(
      file,
      (p) => onProgress?.({ phase: 'hashing', progressPercent: p.percent }),
      signal,
    );

    // Step 2: Cache check
    onProgress?.({ phase: 'checking_cache', progressPercent: 0 });
    const cacheResult = await this.checkHash(hash, file.name);

    if (cacheResult.found && cacheResult.result) {
      const result = cacheResult.result as unknown as ProcessingResult;
      onProgress?.({
        phase: 'complete',
        result,
        processingTimeSeconds: 0,
        progressPercent: 100,
      });
      return result;
    }

    // Step 3: Two-step upload (check → upload)
    const sessionId = await this.createSession(hash, file.name, file.size, signal);

    // Step 4: Upload with XHR progress
    onProgress?.({ phase: 'uploading', bytesReceived: 0, totalBytes: file.size, progressPercent: 0, speedBps: 0, etaSeconds: 0 });
    await uploadFile({
      baseUrl: this.baseUrl,
      apiKey: this.apiKey,
      sessionId,
      file,
      config: mergedConfig,
      onProgress: (p) => onProgress?.({
        phase: 'uploading',
        bytesReceived: p.bytesLoaded,
        totalBytes: p.bytesTotal,
        progressPercent: p.percent,
        speedBps: 0,
        etaSeconds: 0,
      }),
      signal,
    });

    // Step 5: Connect to WebSocket for processing progress
    try {
      return await connectWebSocket({
        baseUrl: this.baseUrl,
        sessionId,
        onProgress,
        signal,
      });
    } catch {
      // Fallback to polling if WS fails
      return await pollUntilComplete({
        baseUrl: this.baseUrl,
        apiKey: this.apiKey,
        sessionId,
        onProgress,
        signal,
      });
    }
  }

  // ── Hash check ─────────────────────────────────────────────────────────

  /** Check if a file hash exists in the cache. */
  async checkHash(hash: string, fileName?: string): Promise<HashCheckResponse> {
    const body: Record<string, unknown> = { file_hash: hash };
    if (fileName) body.file_name = fileName;

    const resp = await this.fetch('/hash-check', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const data = await resp.json();
    return {
      found: data.found,
      result: data.result ?? undefined,
      stats: data.stats
        ? {
            firstUploadedAt: data.stats.first_uploaded_at,
            accessCount: data.stats.access_count ?? 0,
            fromCache: data.stats.from_cache ?? false,
          }
        : undefined,
      summary: data.summary
        ? {
            documentType: data.summary.document_type,
            totalTables: data.summary.total_tables ?? 0,
            totalRows: data.summary.total_rows ?? 0,
            totalSheets: data.summary.total_sheets ?? 0,
            totalTextLength: data.summary.total_text_length ?? 0,
            s3Key: data.summary.s3_key,
          }
        : undefined,
    };
  }

  // ── Standalone hash computation ────────────────────────────────────────

  /** Compute SHA-256 hash of a file with progress. */
  async computeHash(
    file: File,
    onProgress?: (percent: number) => void,
    signal?: AbortSignal,
  ): Promise<string> {
    return computeFileHash(
      file,
      (p) => onProgress?.(p.percent),
      signal,
    );
  }

  // ── Batch processing ───────────────────────────────────────────────────

  /** Process multiple files in parallel. */
  async processBatch(
    files: File[],
    options?: {
      config?: ProcessingConfig;
      onFileProgress?: (fileIndex: number, progress: ProgressEvent) => void;
      signal?: AbortSignal;
      concurrency?: number;
    },
  ): Promise<ProcessingResult[]> {
    const { config, onFileProgress, signal, concurrency = 3 } = options ?? {};
    const results: ProcessingResult[] = new Array(files.length);
    let nextIndex = 0;

    const worker = async () => {
      while (nextIndex < files.length) {
        const idx = nextIndex++;
        results[idx] = await this.processFile(files[idx], {
          config,
          onProgress: (p) => onFileProgress?.(idx, p),
          signal,
        });
      }
    };

    const workers = Array.from({ length: Math.min(concurrency, files.length) }, () => worker());
    await Promise.all(workers);
    return results;
  }

  // ── Connect to existing session ────────────────────────────────────────

  /** Subscribe to progress of an existing session. */
  async connectToSession(
    sessionId: string,
    onProgress: (event: ProgressEvent) => void,
    signal?: AbortSignal,
  ): Promise<ProcessingResult> {
    try {
      return await connectWebSocket({
        baseUrl: this.baseUrl,
        sessionId,
        onProgress,
        signal,
      });
    } catch {
      return await pollUntilComplete({
        baseUrl: this.baseUrl,
        apiKey: this.apiKey,
        sessionId,
        onProgress,
        signal,
      });
    }
  }

  // ── Internal helpers ───────────────────────────────────────────────────

  /** Create a session via the two-step protocol: POST /queue/check */
  private async createSession(
    hash: string,
    fileName: string,
    fileSize: number,
    signal?: AbortSignal,
  ): Promise<string> {
    const resp = await this.fetch('/queue/check', {
      method: 'POST',
      body: JSON.stringify({
        file_hash: hash,
        file_name: fileName,
        file_size: fileSize,
      }),
      signal,
    });

    const data = await resp.json();
    return data.session_id;
  }

  private async fetch(path: string, init?: RequestInit): Promise<Response> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init?.headers as Record<string, string> ?? {}),
    };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    let resp: Response;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      // Combine external signal with timeout
      const signal = init?.signal;
      if (signal?.aborted) throw new AbortError();
      signal?.addEventListener('abort', () => controller.abort(), { once: true });

      resp = await fetch(url, {
        ...init,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
    } catch (err) {
      if (err instanceof AbortError) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') throw new AbortError();
      throw new NetworkError(`Request to ${path} failed`, err);
    }

    if (resp.ok) return resp;

    if (resp.status === 401 || resp.status === 403) {
      throw new AuthError();
    }
    if (resp.status === 429) {
      const retryAfter = resp.headers.get('Retry-After');
      throw new RateLimitError(retryAfter ? parseInt(retryAfter, 10) : undefined);
    }

    let body: unknown;
    try {
      body = await resp.json();
    } catch {
      // ignore
    }

    const detail = (body as Record<string, unknown>)?.detail as string | undefined;
    throw new ApiError(detail ?? `Request failed (${resp.status})`, resp.status, body);
  }

  private mergeConfig(override?: ProcessingConfig): ProcessingConfig | undefined {
    if (!this.defaultConfig && !override) return undefined;
    return { ...this.defaultConfig, ...override };
  }
}
