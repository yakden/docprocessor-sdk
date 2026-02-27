import { useState, useEffect, useRef } from 'react';
import { computeFileHash } from '@docprocessor/core';

export interface UseFileHashResult {
  hash: string | null;
  isHashing: boolean;
  progress: number;
  error: Error | null;
}

/**
 * Compute SHA-256 hash of a file with progress tracking.
 * Automatically starts when `file` changes. Pass `null` to reset.
 */
export function useFileHash(file: File | null): UseFileHashResult {
  const [hash, setHash] = useState<string | null>(null);
  const [isHashing, setIsHashing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!file) {
      setHash(null);
      setIsHashing(false);
      setProgress(0);
      setError(null);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsHashing(true);
    setHash(null);
    setError(null);
    setProgress(0);

    computeFileHash(
      file,
      (p) => setProgress(p.percent),
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setHash(result);
          setIsHashing(false);
          setProgress(100);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setIsHashing(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [file]);

  return { hash, isHashing, progress, error };
}
