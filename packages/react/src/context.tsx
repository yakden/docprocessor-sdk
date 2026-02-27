import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { DocProcessorClient, type ClientConfig } from '@docprocessor/core';

interface DocProcessorContextValue {
  client: DocProcessorClient;
}

const DocProcessorContext = createContext<DocProcessorContextValue | null>(null);

export interface DocProcessorProviderProps {
  config: ClientConfig;
  children: ReactNode;
}

export function DocProcessorProvider({ config, children }: DocProcessorProviderProps) {
  const client = useMemo(() => new DocProcessorClient(config), [config.baseUrl, config.apiKey]);

  return (
    <DocProcessorContext.Provider value={{ client }}>
      {children}
    </DocProcessorContext.Provider>
  );
}

export function useDocProcessorContext(): DocProcessorContextValue {
  const ctx = useContext(DocProcessorContext);
  if (!ctx) {
    throw new Error('useDocProcessor must be used within a <DocProcessorProvider>');
  }
  return ctx;
}
