import type { ProcessingResult } from '@docprocessor/core';

// ─── Drop Zone ───────────────────────────────────────────────────────────────

export interface DropZoneOptions {
  /** Accept filter (e.g. ".pdf,.docx,.xlsx") */
  accept?: string;
  /** Allow multiple files */
  multiple?: boolean;
}

/**
 * Create a drag-and-drop zone on an existing element.
 * Returns a cleanup function.
 */
export function createDropZone(
  element: HTMLElement,
  onFiles: (files: File[]) => void,
  options?: DropZoneOptions,
): () => void {
  const { accept, multiple = false } = options ?? {};

  const acceptSet = accept
    ? new Set(accept.split(',').map((s) => s.trim().toLowerCase()))
    : null;

  function filterFiles(fileList: FileList): File[] {
    const files = Array.from(fileList);
    if (!acceptSet) return multiple ? files : files.slice(0, 1);

    const filtered = files.filter((f) => {
      const ext = '.' + f.name.split('.').pop()?.toLowerCase();
      return acceptSet.has(ext) || acceptSet.has(f.type);
    });

    return multiple ? filtered : filtered.slice(0, 1);
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    element.classList.add('dp-dragover');
  }

  function onDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    element.classList.remove('dp-dragover');
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    element.classList.remove('dp-dragover');
    if (e.dataTransfer?.files.length) {
      const files = filterFiles(e.dataTransfer.files);
      if (files.length) onFiles(files);
    }
  }

  // Hidden file input for click-to-select
  const input = document.createElement('input');
  input.type = 'file';
  input.style.display = 'none';
  if (accept) input.accept = accept;
  if (multiple) input.multiple = true;

  function onInputChange() {
    if (input.files?.length) {
      onFiles(Array.from(input.files));
      input.value = '';
    }
  }

  function onClick() {
    input.click();
  }

  element.addEventListener('dragover', onDragOver);
  element.addEventListener('dragleave', onDragLeave);
  element.addEventListener('drop', onDrop);
  element.addEventListener('click', onClick);
  input.addEventListener('change', onInputChange);
  element.appendChild(input);

  return () => {
    element.removeEventListener('dragover', onDragOver);
    element.removeEventListener('dragleave', onDragLeave);
    element.removeEventListener('drop', onDrop);
    element.removeEventListener('click', onClick);
    input.removeEventListener('change', onInputChange);
    input.remove();
  };
}

// ─── Progress Bar ────────────────────────────────────────────────────────────

export interface ProgressBarController {
  update(percent: number, label?: string): void;
  destroy(): void;
}

/**
 * Create a progress bar inside a container element.
 */
export function createProgressBar(container: HTMLElement): ProgressBarController {
  const wrapper = document.createElement('div');
  wrapper.className = 'dp-progress';

  const bar = document.createElement('div');
  bar.className = 'dp-progress-bar';
  bar.style.width = '0%';
  bar.style.height = '100%';
  bar.style.transition = 'width 0.3s ease';

  const label = document.createElement('div');
  label.className = 'dp-progress-label';

  wrapper.appendChild(bar);
  wrapper.appendChild(label);
  container.appendChild(wrapper);

  return {
    update(percent: number, text?: string) {
      bar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
      if (text !== undefined) label.textContent = text;
    },
    destroy() {
      wrapper.remove();
    },
  };
}

// ─── Result Renderer ─────────────────────────────────────────────────────────

export interface ResultRendererController {
  render(result: ProcessingResult): void;
  destroy(): void;
}

/**
 * Create a result renderer inside a container element.
 * Displays text, tables, and metadata in tabbed sections.
 */
export function createResultRenderer(container: HTMLElement): ResultRendererController {
  const wrapper = document.createElement('div');
  wrapper.className = 'dp-result';
  container.appendChild(wrapper);

  return {
    render(result: ProcessingResult) {
      wrapper.innerHTML = '';

      // Tabs
      const tabs = document.createElement('div');
      tabs.className = 'dp-result-tabs';
      const sections: Array<{ label: string; el: HTMLElement }> = [];

      // Text tab
      if (result.text.length > 0) {
        const textEl = document.createElement('div');
        textEl.className = 'dp-result-text';
        for (const t of result.text) {
          const p = document.createElement('p');
          p.textContent = t;
          textEl.appendChild(p);
        }
        sections.push({ label: 'Text', el: textEl });
      }

      // Tables tab
      if (result.tables.length > 0) {
        const tablesEl = document.createElement('div');
        tablesEl.className = 'dp-result-tables';

        for (const table of result.tables) {
          const tableEl = document.createElement('table');
          tableEl.className = 'dp-table';

          // Header
          const thead = document.createElement('thead');
          const headerRow = document.createElement('tr');
          for (const col of table.columns) {
            const th = document.createElement('th');
            th.textContent = col;
            headerRow.appendChild(th);
          }
          thead.appendChild(headerRow);
          tableEl.appendChild(thead);

          // Body (lazy: first 10 rows)
          const tbody = document.createElement('tbody');
          const rows = table.data.slice(0, 10);
          for (const row of rows) {
            const tr = document.createElement('tr');
            for (const col of table.columns) {
              const td = document.createElement('td');
              td.textContent = String(row[col] ?? '');
              tr.appendChild(td);
            }
            tbody.appendChild(tr);
          }
          tableEl.appendChild(tbody);

          if (table.data.length > 10) {
            const more = document.createElement('div');
            more.className = 'dp-table-more';
            more.textContent = `Showing 10 of ${table.totalRows ?? table.data.length} rows`;
            tablesEl.appendChild(tableEl);
            tablesEl.appendChild(more);
          } else {
            tablesEl.appendChild(tableEl);
          }
        }

        sections.push({ label: 'Tables', el: tablesEl });
      }

      // Metadata tab
      if (Object.keys(result.metadata).length > 0) {
        const metaEl = document.createElement('pre');
        metaEl.className = 'dp-result-metadata';
        metaEl.textContent = JSON.stringify(result.metadata, null, 2);
        sections.push({ label: 'Metadata', el: metaEl });
      }

      // Build tabs UI
      let activeIdx = 0;
      for (let i = 0; i < sections.length; i++) {
        const btn = document.createElement('button');
        btn.className = 'dp-result-tab' + (i === 0 ? ' dp-active' : '');
        btn.textContent = sections[i].label;
        btn.addEventListener('click', () => {
          for (let j = 0; j < sections.length; j++) {
            sections[j].el.style.display = j === i ? '' : 'none';
            tabs.children[j].classList.toggle('dp-active', j === i);
          }
          activeIdx = i;
        });
        tabs.appendChild(btn);
      }

      wrapper.appendChild(tabs);
      for (let i = 0; i < sections.length; i++) {
        sections[i].el.style.display = i === activeIdx ? '' : 'none';
        wrapper.appendChild(sections[i].el);
      }
    },
    destroy() {
      wrapper.remove();
    },
  };
}
