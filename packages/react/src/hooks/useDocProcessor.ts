import { useDocProcessorContext } from '../context.js';

/** Returns the DocProcessorClient from context. */
export function useDocProcessor() {
  return useDocProcessorContext().client;
}
