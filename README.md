# DocProcessor SDK

TypeScript SDK for the [DocProcessor](https://github.com/yakden/docprocessor) document processing microservice. Extract text, tables, and metadata from PDFs, Word, Excel, PowerPoint, images (OCR), HTML, and email files.

## Packages

| Package | Description |
|---------|-------------|
| [`@docprocessor/core`](./packages/core) | Zero-dependency TypeScript client — hash, upload, WebSocket progress, polling fallback |
| [`@docprocessor/react`](./packages/react) | React hooks & unstyled components — `useUpload`, `useFileHash`, `<FileUpload>`, `<ResultView>` |
| [`@docprocessor/vanilla`](./packages/vanilla) | Framework-agnostic DOM helpers + UMD/IIFE build for `<script>` tags |

## Quick Start

### Install

```bash
# Core only
npm install @docprocessor/core

# React
npm install @docprocessor/react

# Vanilla (includes core)
npm install @docprocessor/vanilla
```

### Core SDK

```typescript
import { DocProcessorClient } from '@docprocessor/core';

const client = new DocProcessorClient({
  baseUrl: 'https://your-server.com/api',
  apiKey: 'dp_live_...',
});

// Full flow: hash → cache check → upload → WebSocket → result
const result = await client.processFile(file, {
  config: { extractTargets: ['text', 'tables'] },
  onProgress: (p) => console.log(p.phase, p.progressPercent + '%'),
});

console.log(result.text);    // string[]
console.log(result.tables);  // TableResult[]
```

### React

```tsx
import { DocProcessorProvider, FileUpload, ProgressTracker, ResultView, useUpload } from '@docprocessor/react';

function App() {
  const { status, progress, result, error, reset } = useUpload();

  return (
    <DocProcessorProvider config={{ baseUrl: '/api', apiKey: '...' }}>
      {status === 'idle' && <FileUpload accept=".pdf,.docx" />}
      {status !== 'idle' && <ProgressTracker progress={progress} />}
      {result && <ResultView result={result} />}
    </DocProcessorProvider>
  );
}
```

### Vanilla (CDN / `<script>`)

```html
<script src="https://unpkg.com/@docprocessor/vanilla/dist/index.global.js"></script>
<script>
  const { DocProcessorClient, createDropZone, createProgressBar } = DocProcessor;
  const client = new DocProcessorClient({ baseUrl: '/api' });

  createDropZone(document.getElementById('drop'), async (files) => {
    const bar = createProgressBar(document.getElementById('progress'));
    const result = await client.processFile(files[0], {
      onProgress: (p) => bar.update(p.progressPercent, p.phase),
    });
    console.log(result);
  });
</script>
```

## Features

- **Streaming SHA-256** — hash files client-side before upload (cache dedup)
- **Two-step upload** — check cache first, upload only on miss
- **Real-time progress** — WebSocket with automatic reconnect + HTTP polling fallback
- **Upload progress** — XHR-based upload with `speed_bps` and `eta_seconds`
- **Batch processing** — `processBatch()` with configurable concurrency
- **Typed errors** — `ApiError`, `AuthError`, `RateLimitError`, `AbortError`, etc.
- **Cancellation** — full `AbortSignal` support throughout
- **Tree-shakable** — ESM + CJS dual output, zero runtime dependencies in core

## Development

```bash
# Clone
git clone https://github.com/yakden/docprocessor-sdk.git
cd docprocessor-sdk

# Install
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Dev mode (watch)
pnpm dev
```

## Examples

```bash
# React + Vite
cd examples/react-vite && pnpm dev

# Vanilla HTML
cd examples/vanilla-html && pnpm dev

# Next.js
cd examples/nextjs && pnpm dev
```

Set `VITE_API_URL` / `NEXT_PUBLIC_API_URL` to point to your DocProcessor gateway.

## Architecture

```
File → computeHash(SHA-256) → checkHash(cache?) → uploadFile(XHR) → WebSocket(progress) → Result
       ├── progress: hashing    ├── cache hit → done   ├── upload %       ├── queued (pos)
       └── progress: 0-100%     └── cache miss          └── speed/ETA      ├── processing (stage)
                                     → createSession                       └── complete (result)
```

## License

MIT
