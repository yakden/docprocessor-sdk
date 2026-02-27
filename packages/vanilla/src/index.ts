// Re-export everything from core
export * from '@docprocessor/core';

// DOM helpers
export { createDropZone, createProgressBar, createResultRenderer } from './ui-helpers.js';
export type {
  DropZoneOptions,
  ProgressBarController,
  ResultRendererController,
} from './ui-helpers.js';
