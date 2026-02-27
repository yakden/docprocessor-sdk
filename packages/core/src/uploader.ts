import { AbortError, ApiError, AuthError, NetworkError, RateLimitError } from './errors.js';
import type { ProcessingConfig } from './types.js';

export interface UploadProgress {
  bytesLoaded: number;
  bytesTotal: number;
  percent: number;
}

export interface UploadOptions {
  baseUrl: string;
  apiKey?: string;
  sessionId: string;
  file: File;
  config?: ProcessingConfig;
  onProgress?: (progress: UploadProgress) => void;
  signal?: AbortSignal;
}

export interface UploadResult {
  taskId?: string;
  status: string;
  message?: string;
}

/**
 * Upload a file to the queue service using XHR (for upload progress events).
 * fetch() does not support upload progress in most browsers.
 */
export function uploadFile(options: UploadOptions): Promise<UploadResult> {
  const { baseUrl, apiKey, sessionId, file, config, onProgress, signal } = options;

  return new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${baseUrl}/queue/upload/${sessionId}`;

    xhr.open('POST', url, true);

    if (apiKey) {
      xhr.setRequestHeader('Authorization', `Bearer ${apiKey}`);
    }

    // Upload progress
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        onProgress?.({
          bytesLoaded: e.loaded,
          bytesTotal: e.total,
          percent: Math.round((e.loaded / e.total) * 100),
        });
      }
    });

    xhr.addEventListener('load', () => {
      try {
        const body = JSON.parse(xhr.responseText);

        if (xhr.status === 200 || xhr.status === 202) {
          resolve({
            taskId: body.task_id,
            status: body.status ?? 'accepted',
            message: body.message,
          });
        } else if (xhr.status === 401 || xhr.status === 403) {
          reject(new AuthError(body.detail ?? 'Authentication failed'));
        } else if (xhr.status === 429) {
          reject(new RateLimitError());
        } else {
          reject(new ApiError(body.detail ?? `Upload failed (${xhr.status})`, xhr.status, body));
        }
      } catch {
        reject(new ApiError(`Upload failed (${xhr.status})`, xhr.status));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new NetworkError('Upload failed — network error'));
    });

    xhr.addEventListener('timeout', () => {
      reject(new NetworkError('Upload timed out'));
    });

    // Abort support
    if (signal) {
      if (signal.aborted) {
        reject(new AbortError());
        return;
      }
      signal.addEventListener('abort', () => {
        xhr.abort();
        reject(new AbortError());
      }, { once: true });
    }

    // Build FormData
    const formData = new FormData();
    formData.append('file', file, file.name);

    if (config) {
      if (config.extractTargets) {
        formData.append('extract_targets', JSON.stringify(config.extractTargets));
      }
      if (config.maxTableRows != null) {
        formData.append('max_table_rows', String(config.maxTableRows));
      }
      if (config.maxTextLength != null) {
        formData.append('max_text_length', String(config.maxTextLength));
      }
    }

    xhr.send(formData);
  });
}
