import { FileUpload, ProgressTracker, ResultView, useUpload } from '@docprocessor/react';

export function App() {
  const { status, progress, result, error, upload, reset } = useUpload();

  return (
    <div>
      <h1>DocProcessor SDK — React Example</h1>

      {status === 'idle' && (
        <FileUpload
          accept=".pdf,.docx,.xlsx,.png,.jpg"
          className="drop-zone"
          dragOverClassName="dp-dragover"
        >
          {({ openFilePicker, isDragOver }) => (
            <div>
              <p>{isDragOver ? 'Drop file here!' : 'Drag & drop a document here'}</p>
              <p style={{ marginTop: 8, color: '#888' }}>
                or{' '}
                <button type="button" onClick={openFilePicker} style={{ color: '#3b82f6', cursor: 'pointer', border: 'none', background: 'none', textDecoration: 'underline' }}>
                  browse files
                </button>
              </p>
              <p style={{ marginTop: 8, fontSize: 12, color: '#aaa' }}>
                Supports: PDF, Word, Excel, Images
              </p>
            </div>
          )}
        </FileUpload>
      )}

      {status !== 'idle' && status !== 'complete' && status !== 'error' && (
        <ProgressTracker progress={progress} />
      )}

      {status === 'error' && (
        <div style={{ color: 'red', marginTop: 16 }}>
          <p>Error: {error?.message}</p>
          <button type="button" onClick={reset} style={{ marginTop: 8 }}>Try again</button>
        </div>
      )}

      {status === 'complete' && result && (
        <div className="result">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h2>Result ({result.type})</h2>
            <button type="button" onClick={reset}>Upload another</button>
          </div>
          <ResultView result={result} />
        </div>
      )}
    </div>
  );
}
