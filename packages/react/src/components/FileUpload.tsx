import { useCallback, useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { ProcessingConfig } from '@docprocessor/core';
import { useUpload, type UploadStatus } from '../hooks/useUpload.js';

export interface FileUploadProps {
  /** File type filter (e.g. ".pdf,.docx,.xlsx") */
  accept?: string;
  /** Processing config override */
  config?: ProcessingConfig;
  /** Max file size in bytes */
  maxSize?: number;
  /** CSS class for the drop zone container */
  className?: string;
  /** CSS class applied during drag-over */
  dragOverClassName?: string;
  /** Custom rendering via render prop */
  children?: (state: FileUploadRenderState) => ReactNode;
}

export interface FileUploadRenderState {
  status: UploadStatus;
  isDragOver: boolean;
  fileName: string | null;
  progress: number;
  error: string | null;
  openFilePicker: () => void;
}

/**
 * Drag-and-drop file upload component with full processing flow.
 * Unstyled by default — use className and render props for custom UI.
 */
export function FileUpload({
  accept,
  config,
  maxSize,
  className = '',
  dragOverClassName = 'dp-dragover',
  children,
}: FileUploadProps) {
  const { status, progress, result, error, upload, reset } = useUpload();
  const [isDragOver, setIsDragOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const acceptSet = accept
    ? new Set(accept.split(',').map((s) => s.trim().toLowerCase()))
    : null;

  const validateFile = useCallback((file: File): string | null => {
    if (maxSize && file.size > maxSize) {
      return `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max: ${(maxSize / 1024 / 1024).toFixed(1)} MB`;
    }
    if (acceptSet) {
      const ext = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!acceptSet.has(ext)) {
        return `File type ${ext} is not accepted`;
      }
    }
    return null;
  }, [maxSize, acceptSet]);

  const handleFile = useCallback((file: File) => {
    const err = validateFile(file);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    setFileName(file.name);
    upload(file, config);
  }, [upload, config, validateFile]);

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const onDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const onDrop = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer?.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const openFilePicker = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const onInputChange = useCallback(() => {
    const file = inputRef.current?.files?.[0];
    if (file) {
      handleFile(file);
      if (inputRef.current) inputRef.current.value = '';
    }
  }, [handleFile]);

  const progressPercent = progress?.progressPercent ?? 0;
  const errorMsg = validationError ?? (error?.message || null);

  const renderState: FileUploadRenderState = {
    status,
    isDragOver,
    fileName,
    progress: progressPercent,
    error: errorMsg,
    openFilePicker,
  };

  const containerClass = [className, isDragOver ? dragOverClassName : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={containerClass}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: 'none' }}
        onChange={onInputChange}
      />
      {children ? (
        children(renderState)
      ) : (
        <div>
          <p>Drag & drop a file here, or <button type="button" onClick={openFilePicker}>browse</button></p>
          {fileName && <p>File: {fileName}</p>}
          {status !== 'idle' && status !== 'error' && (
            <p>Status: {status} ({Math.round(progressPercent)}%)</p>
          )}
          {errorMsg && <p style={{ color: 'red' }}>{errorMsg}</p>}
        </div>
      )}
    </div>
  );
}
