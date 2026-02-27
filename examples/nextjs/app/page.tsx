'use client';

import { DocProcessorProvider, FileUpload, ProgressTracker, ResultView, useUpload } from '@docprocessor/react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8888/api';
const API_KEY = process.env.NEXT_PUBLIC_API_KEY || '';

function UploadPage() {
  const { status, progress, result, error, reset } = useUpload();

  return (
    <div>
      <h1>DocProcessor SDK — Next.js Example</h1>

      {status === 'idle' && (
        <FileUpload
          accept=".pdf,.docx,.xlsx,.png,.jpg"
          className="drop-zone"
        />
      )}

      {status !== 'idle' && status !== 'complete' && status !== 'error' && (
        <ProgressTracker progress={progress} />
      )}

      {status === 'error' && (
        <div style={{ color: 'red', marginTop: 16 }}>
          <p>Error: {error?.message}</p>
          <button onClick={reset}>Try again</button>
        </div>
      )}

      {status === 'complete' && result && (
        <div style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <h2>Result ({result.type})</h2>
            <button onClick={reset}>Upload another</button>
          </div>
          <ResultView result={result} />
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <DocProcessorProvider config={{ baseUrl: API_URL, apiKey: API_KEY || undefined }}>
      <UploadPage />
    </DocProcessorProvider>
  );
}
