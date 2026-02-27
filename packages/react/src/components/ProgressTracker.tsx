import type { ProgressEvent, ProgressPhase } from '@docprocessor/core';
import type { ReactNode } from 'react';

export interface ProgressTrackerProps {
  progress: ProgressEvent | null;
  className?: string;
  /** Custom rendering */
  children?: (state: ProgressTrackerRenderState) => ReactNode;
}

export interface ProgressTrackerRenderState {
  phase: ProgressPhase | null;
  percent: number;
  label: string;
  detail: string;
}

const PHASE_LABELS: Record<ProgressPhase, string> = {
  hashing: 'Hashing file...',
  checking_cache: 'Checking cache...',
  uploading: 'Uploading...',
  queued: 'In queue',
  processing: 'Processing...',
  complete: 'Complete',
  error: 'Error',
};

function getDetail(progress: ProgressEvent): string {
  switch (progress.phase) {
    case 'uploading': {
      const mb = (progress.bytesReceived / 1024 / 1024).toFixed(1);
      const totalMb = (progress.totalBytes / 1024 / 1024).toFixed(1);
      const speed = progress.speedBps > 0
        ? ` — ${(progress.speedBps / 1024 / 1024).toFixed(1)} MB/s`
        : '';
      return `${mb} / ${totalMb} MB${speed}`;
    }
    case 'queued':
      return `Position ${progress.position} of ${progress.totalInQueue}` +
        (progress.estimatedWaitSeconds > 0 ? ` (~${Math.ceil(progress.estimatedWaitSeconds)}s)` : '');
    case 'processing':
      return progress.stage;
    case 'error':
      return progress.detail;
    default:
      return '';
  }
}

/**
 * Displays processing phases: upload → queue → processing → complete.
 * Unstyled by default — use className and render props.
 */
export function ProgressTracker({ progress, className, children }: ProgressTrackerProps) {
  const phase = progress?.phase ?? null;
  const percent = progress?.progressPercent ?? 0;
  const label = phase ? PHASE_LABELS[phase] : '';
  const detail = progress ? getDetail(progress) : '';

  const state: ProgressTrackerRenderState = { phase, percent, label, detail };

  if (children) {
    return <>{children(state)}</>;
  }

  if (!progress) return null;

  return (
    <div className={className}>
      <div>{label}</div>
      {detail && <div>{detail}</div>}
      <div
        style={{
          width: '100%',
          height: 4,
          background: '#e0e0e0',
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: '100%',
            background: phase === 'error' ? '#ef4444' : '#3b82f6',
            transition: 'width 0.3s ease',
          }}
        />
      </div>
    </div>
  );
}
