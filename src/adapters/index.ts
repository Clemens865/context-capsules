/**
 * Adapter exports for LLM platform deployment
 */
export { BaseAdapter, AbstractAdapter, AdapterConfig, AdapterFactory, AdapterMetadata } from './base.js';
export { ClaudeAdapter, ClaudeAdapterConfig, createClaudeAdapter } from './claude.js';
export { GPTAdapter, GPTAdapterConfig, createGPTAdapter } from './gpt.js';
export { OllamaAdapter, OllamaConfig, OllamaModel } from './ollama.js';
export { OllamaAdapterWrapper, OllamaAdapterConfig, createOllamaAdapter } from './ollama-wrapper.js';
export {
  AdapterRegistry,
  RegistryError,
  getRegistry,
  getAdapter
} from './registry.js';

// Re-export registry functions for convenience
import { getRegistry as _getRegistry } from './registry.js';

/**
 * Convenience function to list all available adapters
 *
 * @returns Array of adapter names
 */
export function listAdapters(): string[] {
  return _getRegistry().getAdapterNames();
}

/**
 * Convenience function to get all configured adapters
 *
 * @returns Promise resolving to array of configured adapter names
 */
export async function getConfiguredAdapters(): Promise<string[]> {
  return _getRegistry().getConfiguredAdapters();
}

/**
 * Convenience function to perform health check on all adapters
 *
 * @returns Promise resolving to health check results
 */
export async function healthCheckAdapters() {
  return _getRegistry().healthCheckAll();
}
