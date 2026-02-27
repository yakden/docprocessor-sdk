import { useState, type ReactNode } from 'react';
import type { ProcessingResult, TableResult } from '@docprocessor/core';

export interface ResultViewProps {
  result: ProcessingResult | null;
  className?: string;
  /** Number of table rows to show initially (default: 10) */
  initialRowCount?: number;
  /** Custom rendering */
  children?: (state: ResultViewRenderState) => ReactNode;
}

export interface ResultViewRenderState {
  result: ProcessingResult;
  activeTab: 'text' | 'tables' | 'metadata';
  setActiveTab: (tab: 'text' | 'tables' | 'metadata') => void;
  tabs: Array<'text' | 'tables' | 'metadata'>;
}

/**
 * Display processing results with Text/Tables/Metadata tabs.
 * Unstyled — use className and render props.
 */
export function ResultView({
  result,
  className,
  initialRowCount = 10,
  children,
}: ResultViewProps) {
  const [activeTab, setActiveTab] = useState<'text' | 'tables' | 'metadata'>('text');

  if (!result) return null;

  const tabs: Array<'text' | 'tables' | 'metadata'> = [];
  if (result.text.length > 0) tabs.push('text');
  if (result.tables.length > 0) tabs.push('tables');
  if (Object.keys(result.metadata).length > 0) tabs.push('metadata');

  if (children) {
    return <>{children({ result, activeTab, setActiveTab, tabs })}</>;
  }

  return (
    <div className={className}>
      {/* Tab buttons */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '4px 12px',
              border: '1px solid #ccc',
              borderRadius: 4,
              background: activeTab === tab ? '#3b82f6' : 'transparent',
              color: activeTab === tab ? '#fff' : 'inherit',
              cursor: 'pointer',
            }}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'text' && (
        <div>
          {result.text.map((t, i) => (
            <p key={i} style={{ whiteSpace: 'pre-wrap' }}>{t}</p>
          ))}
        </div>
      )}

      {activeTab === 'tables' && (
        <div>
          {result.tables.map((table, i) => (
            <LazyTable key={i} table={table} initialRowCount={initialRowCount} />
          ))}
        </div>
      )}

      {activeTab === 'metadata' && (
        <pre style={{ overflow: 'auto', fontSize: 13 }}>
          {JSON.stringify(result.metadata, null, 2)}
        </pre>
      )}
    </div>
  );
}

function LazyTable({ table, initialRowCount }: { table: TableResult; initialRowCount: number }) {
  const [visibleRows, setVisibleRows] = useState(initialRowCount);
  const totalRows = table.data.length;
  const rows = table.data.slice(0, visibleRows);

  return (
    <div style={{ marginBottom: 16, overflow: 'auto' }}>
      {table.source && (
        <div style={{ fontWeight: 'bold', marginBottom: 4 }}>{table.source}</div>
      )}
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr>
            {table.columns.map((col) => (
              <th
                key={col}
                style={{ border: '1px solid #ddd', padding: '4px 8px', textAlign: 'left' }}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {table.columns.map((col) => (
                <td key={col} style={{ border: '1px solid #ddd', padding: '4px 8px' }}>
                  {String(row[col] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {visibleRows < totalRows && (
        <button
          type="button"
          onClick={() => setVisibleRows((v) => Math.min(v + initialRowCount, totalRows))}
          style={{ marginTop: 4 }}
        >
          Show more ({totalRows - visibleRows} remaining)
        </button>
      )}
      {table.truncated && (
        <div style={{ color: '#888', fontSize: 12, marginTop: 4 }}>
          Table truncated — {table.totalRows ?? '?'} total rows on server
        </div>
      )}
    </div>
  );
}
