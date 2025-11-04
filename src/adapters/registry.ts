/**
 * Adapter Registry for Context Capsule Deployment
 *
 * This module provides a centralized registry for managing deployment adapters.
 * It implements the Registry and Factory patterns to enable dynamic adapter
 * discovery, registration, and instantiation.
 *
 * Architecture Design:
 * - Registry Pattern: Central point for adapter management
 * - Factory Pattern: Creates adapter instances with proper configuration
 * - Singleton Pattern: Single registry instance per application
 * - Service Locator: Dependency injection via registry lookup
 *
 * Key Features:
 * - Auto-discovery: Automatically discovers and registers adapters
 * - Type-safe: Full TypeScript type checking
 * - Extensible: Easy to add new adapters without modifying core code
 * - Configuration management: Handles adapter-specific configuration
 * - Validation: Ensures adapters meet interface requirements
 */

import { BaseAdapter, AdapterMetadata, AdapterFactory } from './base.js';
import { DeploymentPlatform } from '../types/deployment.js';
import { logger } from '../utils/logger.js';

/**
 * Registry error types
 */
export class RegistryError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'RegistryError';
  }
}

/**
 * Adapter Registry
 *
 * Manages registration, discovery, and instantiation of deployment adapters.
 * Implements singleton pattern to ensure single registry instance.
 */
export class AdapterRegistry {
  private static instance: AdapterRegistry;

  /** Map of registered adapters by name */
  private adapters: Map<string, AdapterMetadata> = new Map();

  /** Map of adapter instances (cached) */
  private instances: Map<string, BaseAdapter> = new Map();

  /** Whether auto-discovery has been performed */
  private discoveryComplete = false;

  /**
   * Private constructor (singleton pattern)
   */
  private constructor() {
    logger.debug('AdapterRegistry initialized');
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): AdapterRegistry {
    if (!AdapterRegistry.instance) {
      AdapterRegistry.instance = new AdapterRegistry();
    }
    return AdapterRegistry.instance;
  }

  /**
   * Register a new adapter
   *
   * @param metadata - Adapter metadata including factory function
   * @throws RegistryError if adapter name already registered
   *
   * Example:
   * ```typescript
   * registry.register({
   *   name: 'claude',
   *   displayName: 'Claude AI',
   *   factory: (config) => new ClaudeAdapter(config),
   *   requiredConfig: ['apiKey']
   * });
   * ```
   */
  public register(metadata: AdapterMetadata): void {
    const { name } = metadata;

    // Validate adapter metadata
    this.validateMetadata(metadata);

    // Check for duplicate registration
    if (this.adapters.has(name)) {
      logger.warn(`Adapter '${name}' already registered, overwriting`);
    }

    this.adapters.set(name, metadata);
    logger.debug(`Registered adapter: ${name} (${metadata.displayName})`);
  }

  /**
   * Unregister an adapter
   *
   * @param name - Adapter name to unregister
   * @returns True if adapter was unregistered, false if not found
   */
  public unregister(name: string): boolean {
    const removed = this.adapters.delete(name);
    if (removed) {
      // Clear cached instance
      this.instances.delete(name);
      logger.debug(`Unregistered adapter: ${name}`);
    }
    return removed;
  }

  /**
   * Get adapter instance
   *
   * Creates and caches adapter instance on first access.
   * Subsequent calls return the cached instance.
   *
   * @param name - Adapter name or platform
   * @param config - Optional configuration override
   * @returns Adapter instance
   * @throws RegistryError if adapter not found
   *
   * Example:
   * ```typescript
   * const adapter = registry.getAdapter('claude', { apiKey: '...' });
   * await adapter.deploy(capsule);
   * ```
   */
  public getAdapter(name: string, config?: Record<string, any>): BaseAdapter {
    // Ensure discovery is complete
    if (!this.discoveryComplete) {
      this.discover();
    }

    const metadata = this.adapters.get(name);
    if (!metadata) {
      throw new RegistryError(
        `Adapter '${name}' not found. Available adapters: ${this.getAdapterNames().join(', ')}`,
        'ADAPTER_NOT_FOUND'
      );
    }

    // Check if we have a cached instance and no config override
    if (!config && this.instances.has(name)) {
      return this.instances.get(name)!;
    }

    // Create new instance
    try {
      const instance = metadata.factory(config);

      // Validate instance implements BaseAdapter
      this.validateAdapter(instance);

      // Cache instance if no config override
      if (!config) {
        this.instances.set(name, instance);
      }

      logger.debug(`Created adapter instance: ${name}`);
      return instance;
    } catch (error) {
      throw new RegistryError(
        `Failed to create adapter '${name}': ${error instanceof Error ? error.message : 'Unknown error'}`,
        'ADAPTER_CREATION_FAILED'
      );
    }
  }

  /**
   * Check if adapter is registered
   *
   * @param name - Adapter name to check
   * @returns True if adapter is registered
   */
  public hasAdapter(name: string): boolean {
    return this.adapters.has(name);
  }

  /**
   * Get all registered adapter names
   *
   * @returns Array of adapter names
   */
  public getAdapterNames(): string[] {
    return Array.from(this.adapters.keys());
  }

  /**
   * Get all registered adapter metadata
   *
   * @returns Array of adapter metadata
   */
  public getAllAdapters(): AdapterMetadata[] {
    return Array.from(this.adapters.values());
  }

  /**
   * Get configured adapters
   *
   * Returns only adapters that are properly configured with credentials
   *
   * @returns Array of configured adapter names
   */
  public async getConfiguredAdapters(): Promise<string[]> {
    const configured: string[] = [];

    for (const name of this.adapters.keys()) {
      try {
        const adapter = this.getAdapter(name);
        const isConfigured = await adapter.isConfigured();
        if (isConfigured) {
          configured.push(name);
        }
      } catch (error) {
        // Skip adapters that fail to instantiate
        logger.debug(`Adapter '${name}' failed configuration check: ${error}`);
      }
    }

    return configured;
  }

  /**
   * Clear all cached adapter instances
   *
   * Useful for testing or when credentials change
   */
  public clearCache(): void {
    this.instances.clear();
    logger.debug('Cleared adapter instance cache');
  }

  /**
   * Auto-discover and register adapters
   *
   * Dynamically imports and registers all available adapters.
   * This method is called automatically on first getAdapter() call.
   *
   * Architecture Note:
   * We use dynamic imports to avoid circular dependencies and
   * allow adapters to be optional dependencies.
   */
  public discover(): void {
    if (this.discoveryComplete) {
      return;
    }

    logger.debug('Starting adapter auto-discovery');

    // Discover built-in adapters
    this.discoverBuiltInAdapters();

    this.discoveryComplete = true;
    logger.info(`Adapter discovery complete. Found ${this.adapters.size} adapters.`);
  }

  /**
   * Discover built-in adapters
   *
   * Registers the standard adapters (Claude, GPT, Ollama)
   * that ship with the core library.
   */
  private discoverBuiltInAdapters(): void {
    // Register Claude adapter
    try {
      this.register({
        name: 'claude',
        displayName: 'Anthropic Claude',
        factory: (config?: Record<string, any>) => {
          const { createClaudeAdapter } = require('./claude.js');
          return createClaudeAdapter(config);
        },
        requiredConfig: ['apiKey'],
        optionalConfig: ['model', 'maxTokens', 'timeout', 'retries'],
        description: 'Deploy capsules to Anthropic Claude via Skills API',
        documentationUrl: 'https://docs.anthropic.com/claude/docs'
      });
      logger.debug('Registered Claude adapter');
    } catch (error) {
      logger.warn(`Failed to register Claude adapter: ${error}`);
    }

    // Register GPT adapter
    try {
      this.register({
        name: 'gpt',
        displayName: 'OpenAI GPT',
        factory: (config?: Record<string, any>) => {
          const { createGPTAdapter } = require('./gpt.js');
          return createGPTAdapter(config);
        },
        requiredConfig: ['apiKey'],
        optionalConfig: ['model', 'organization', 'maxTokens', 'deploymentMethod', 'timeout', 'retries'],
        description: 'Deploy capsules to OpenAI GPT via Assistants API or Custom Instructions',
        documentationUrl: 'https://platform.openai.com/docs/api-reference/assistants'
      });
      logger.debug('Registered GPT adapter');
    } catch (error) {
      logger.warn(`Failed to register GPT adapter: ${error}`);
    }

    // Register Ollama adapter with wrapper
    try {
      this.register({
        name: 'ollama',
        displayName: 'Ollama',
        factory: (config?: Record<string, any>) => {
          const { createOllamaAdapter } = require('./ollama-wrapper.js');
          return createOllamaAdapter(config);
        },
        requiredConfig: [],
        optionalConfig: ['baseUrl', 'model', 'contextWindow', 'temperature', 'topP', 'seed', 'timeout', 'retries'],
        description: 'Deploy capsules to local Ollama installation',
        documentationUrl: 'https://ollama.ai/docs'
      });
      logger.debug('Registered Ollama adapter');
    } catch (error) {
      logger.warn(`Failed to register Ollama adapter: ${error}`);
    }
  }

  /**
   * Health check for a specific adapter
   *
   * @param name - Adapter name to check
   * @returns Health check result with status and details
   */
  public async healthCheck(name: string): Promise<{
    adapter: string;
    configured: boolean;
    credentialsValid: boolean;
    platformMetadata?: any;
    error?: string;
  }> {
    try {
      const adapter = this.getAdapter(name);
      const configured = await adapter.isConfigured();

      if (!configured) {
        return {
          adapter: name,
          configured: false,
          credentialsValid: false,
          error: 'Adapter not configured. Missing required configuration.'
        };
      }

      const credentialsValid = await adapter.validateCredentials();

      if (!credentialsValid) {
        return {
          adapter: name,
          configured: true,
          credentialsValid: false,
          error: 'Invalid credentials'
        };
      }

      const platformMetadata = await adapter.getPlatformMetadata();

      return {
        adapter: name,
        configured: true,
        credentialsValid: true,
        platformMetadata
      };
    } catch (error) {
      return {
        adapter: name,
        configured: false,
        credentialsValid: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Health check all adapters
   *
   * @returns Array of health check results for all registered adapters
   */
  public async healthCheckAll(): Promise<Array<{
    adapter: string;
    configured: boolean;
    credentialsValid: boolean;
    platformMetadata?: any;
    error?: string;
  }>> {
    const results = [];

    for (const name of this.adapters.keys()) {
      const result = await this.healthCheck(name);
      results.push(result);
    }

    return results;
  }

  /**
   * Validate adapter metadata
   *
   * @param metadata - Adapter metadata to validate
   * @throws RegistryError if metadata is invalid
   */
  private validateMetadata(metadata: AdapterMetadata): void {
    if (!metadata.name) {
      throw new RegistryError('Adapter metadata must include name', 'INVALID_METADATA');
    }
    if (!metadata.displayName) {
      throw new RegistryError('Adapter metadata must include displayName', 'INVALID_METADATA');
    }
    if (typeof metadata.factory !== 'function') {
      throw new RegistryError('Adapter metadata must include factory function', 'INVALID_METADATA');
    }
  }

  /**
   * Validate adapter instance
   *
   * Ensures adapter implements all required BaseAdapter methods
   *
   * @param adapter - Adapter instance to validate
   * @throws RegistryError if adapter is invalid
   */
  private validateAdapter(adapter: any): void {
    const requiredMethods = [
      'deploy',
      'undeploy',
      'test',
      'isConfigured',
      'validateCredentials',
      'getPlatformMetadata',
      'getStatus'
    ];

    const optionalMethods = [
      'listDeployments',
      'update',
      'getDeploymentStatus'
    ];

    const requiredProperties = [
      'name',
      'displayName',
      'version',
      'capabilities'
    ];

    // Check required methods
    for (const method of requiredMethods) {
      if (typeof adapter[method] !== 'function') {
        throw new RegistryError(
          `Adapter must implement method: ${method}`,
          'INVALID_ADAPTER'
        );
      }
    }

    // Check required properties
    for (const prop of requiredProperties) {
      if (!(prop in adapter)) {
        throw new RegistryError(
          `Adapter must have property: ${prop}`,
          'INVALID_ADAPTER'
        );
      }
    }

    // Optional methods are allowed but not required (they have defaults in AbstractAdapter)
    logger.debug(
      `Adapter validation passed. Optional methods present: ${
        optionalMethods.filter(m => typeof adapter[m] === 'function').join(', ')
      }`
    );
  }

  /**
   * Get adapter by platform
   *
   * Convenience method to get adapter by deployment platform type
   *
   * @param platform - Deployment platform
   * @param config - Optional configuration
   * @returns Adapter instance
   */
  public getAdapterByPlatform(
    platform: DeploymentPlatform,
    config?: Record<string, any>
  ): BaseAdapter {
    return this.getAdapter(platform, config);
  }

  /**
   * Test all registered adapters
   *
   * Useful for diagnostics and health checks
   *
   * @returns Map of adapter names to test results
   */
  public async testAllAdapters(): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();

    for (const name of this.adapters.keys()) {
      try {
        const adapter = this.getAdapter(name);
        const configured = await adapter.isConfigured();

        if (configured) {
          await adapter.validateCredentials();
          results.set(name, true);
        } else {
          results.set(name, false);
        }
      } catch (error) {
        results.set(name, false);
        logger.debug(`Adapter '${name}' test failed: ${error}`);
      }
    }

    return results;
  }
}

/**
 * Convenience function to get registry instance
 *
 * @returns Singleton registry instance
 */
export function getRegistry(): AdapterRegistry {
  return AdapterRegistry.getInstance();
}

/**
 * Convenience function to get adapter
 *
 * @param name - Adapter name
 * @param config - Optional configuration
 * @returns Adapter instance
 */
export function getAdapter(name: string, config?: Record<string, any>): BaseAdapter {
  return getRegistry().getAdapter(name, config);
}
