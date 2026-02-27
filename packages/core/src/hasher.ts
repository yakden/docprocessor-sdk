import { AbortError } from './errors.js';

const CHUNK_SIZE = 64 * 1024; // 64 KB

export interface HashProgress {
  bytesProcessed: number;
  totalBytes: number;
  percent: number;
}

/**
 * Compute SHA-256 hash of a File using streaming chunks.
 * Uses the Web Crypto API (SubtleCrypto) — zero dependencies.
 *
 * Progress callback fires after each 64 KB chunk.
 */
export async function computeFileHash(
  file: File,
  onProgress?: (progress: HashProgress) => void,
  signal?: AbortSignal,
): Promise<string> {
  const totalBytes = file.size;

  // For empty files, return the SHA-256 of empty input
  if (totalBytes === 0) {
    const empty = await crypto.subtle.digest('SHA-256', new Uint8Array(0));
    return bufferToHex(empty);
  }

  // We need to read chunks and feed them into an incremental hash.
  // SubtleCrypto doesn't support incremental hashing, so we accumulate
  // chunks into a single ArrayBuffer if file < 100 MB, or use a
  // chunked approach with manual SHA-256 for larger files.
  //
  // For browser compat we use SubtleCrypto with full buffer for
  // files up to 100 MB (typical document sizes), and for larger
  // files we still stream but accumulate for the final digest.

  let bytesProcessed = 0;
  const chunks: Uint8Array[] = [];

  let offset = 0;
  while (offset < totalBytes) {
    if (signal?.aborted) {
      throw new AbortError();
    }

    const end = Math.min(offset + CHUNK_SIZE, totalBytes);
    const slice = file.slice(offset, end);
    const buffer = await slice.arrayBuffer();
    chunks.push(new Uint8Array(buffer));

    bytesProcessed = end;
    offset = end;

    onProgress?.({
      bytesProcessed,
      totalBytes,
      percent: Math.round((bytesProcessed / totalBytes) * 100),
    });
  }

  if (signal?.aborted) {
    throw new AbortError();
  }

  // Concatenate all chunks and digest
  const fullBuffer = new Uint8Array(totalBytes);
  let pos = 0;
  for (const chunk of chunks) {
    fullBuffer.set(chunk, pos);
    pos += chunk.length;
  }

  const hashBuffer = await crypto.subtle.digest('SHA-256', fullBuffer);
  return bufferToHex(hashBuffer);
}

function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}
