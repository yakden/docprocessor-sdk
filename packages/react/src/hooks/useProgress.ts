import { useState, useEffect, useRef } from 'react';
import type { ProcessingResult, ProgressEvent } from '@docprocessor/core';
import { useDocProcessorContext } from '../context.js';

export interface UseProgressResult {
  progress: ProgressEvent | null;
  result: ProcessingResult | null;
  error: Error | null;
  isConnected: boolean;
}

/**
 * Subscribe to WebSocket progress for an existing session.
 * Must be used within <DocProcessorProvider>.
 */
export function useProgress(sessionId: string | null): UseProgressResult {
  const { client } = useDocProcessorContext();
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setProgress(null);
      setResult(null);
      setError(null);
      setIsConnected(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsConnected(true);

    client
      .connectToSession(
        sessionId,
        (p) => {
          setProgress(p);
          if (p.phase === 'complete') {
            setResult(p.result);
          }
        },
        controller.signal,
      )
      .then((res) => {
        setResult(res);
        setIsConnected(false);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setIsConnected(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [sessionId, client]);

  return { progress, result, error, isConnected };
}
