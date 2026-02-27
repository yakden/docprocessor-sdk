import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DocProcessorProvider } from '@docprocessor/react';
import { App } from './App.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8888/api';
const API_KEY = import.meta.env.VITE_API_KEY || '';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DocProcessorProvider config={{ baseUrl: API_URL, apiKey: API_KEY || undefined }}>
      <App />
    </DocProcessorProvider>
  </StrictMode>,
);
