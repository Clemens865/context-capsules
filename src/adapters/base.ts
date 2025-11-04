/**
 * Base adapter interface for deploying capsules to different LLM platforms
 */
import { Capsule, DeploymentResult } from '../types/capsule.js';
import { AdapterCapabilities, PlatformMetadata } from '../types/deployment.js';

/**
 * Configuration options for adapters
 */
export interface AdapterConfig {
  apiKey?: string;
  baseUrl?: string;
  timeout?: number;
  retries?: number;
  [key: string]: any;
}

/**
 * Base interface that all LLM adapters must implement
 */
export interface BaseAdapter {
  /**
   * Platform identifier (e.g., 'claude', 'gpt', 'ollama')
   */
  readonly name: string;

  /**
   * Display name for UI
   */
  readonly displayName: string;

  /**
   * Adapter version
   */
  readonly version: string;

  /**
   * Adapter capabilities
   */
  readonly capabilities: AdapterCapabilities;

  /**
   * Check if adapter is properly configured with credentials
   * @returns True if configured and ready to use
   */
  isConfigured(): Promise<boolean>;

  /**
   * Validate credentials and connection
   * @returns True if credentials are valid
   */
  validateCredentials(): Promise<boolean>;

  /**
   * Deploy a capsule to this platform
   * @param capsule - Capsule to deploy
   * @returns Deployment result with platform-specific ID
   */
  deploy(capsule: Capsule): Promise<DeploymentResult>;

  /**
   * Remove a deployed capsule from this platform
   * @param externalId - Platform-specific ID of the deployed capsule
   */
  undeploy(externalId: string): Promise<void>;

  /**
   * Test if a deployed capsule is working
   * @param externalId - Platform-specific ID of the deployed capsule
   * @param testQuery - Query to test the deployment
   * @returns Response from the LLM
   */
  test(externalId: string, testQuery: string): Promise<string>;

  /**
   * Get deployment status
   * @param externalId - Platform-specific ID
   * @returns Status information
   */
  getStatus(externalId: string): Promise<{
    status: 'active' | 'inactive' | 'error';
    lastUsed?: Date;
    metadata?: Record<string, any>;
  }>;

  /**
   * Get platform metadata
   * @returns Platform information and limits
   */
  getPlatformMetadata(): Promise<PlatformMetadata>;

  /**
   * List all deployments on this platform
   * @returns Array of deployment information
   */
  listDeployments?(): Promise<Array<{
    id: string;
    name: string;
    status: string;
    metadata?: Record<string, any>;
  }>>;

  /**
   * Update an existing deployment
   * @param externalId - Platform-specific ID
   * @param capsule - Updated capsule
   * @returns Updated deployment result
   */
  update?(externalId: string, capsule: Capsule): Promise<DeploymentResult>;

  /**
   * Get detailed deployment status (alias for getStatus)
   * @param externalId - Platform-specific ID
   * @returns Status information
   */
  getDeploymentStatus?(externalId: string): Promise<{
    status: 'active' | 'inactive' | 'error';
    lastUsed?: Date;
    metadata?: Record<string, any>;
  }>;
}

/**
 * Abstract base class with common functionality for adapters
 */
export abstract class AbstractAdapter implements BaseAdapter {
  protected config: AdapterConfig;

  constructor(config: AdapterConfig = {}) {
    this.config = {
      timeout: 30000, // 30 seconds default
      retries: 3,
      ...config
    };
  }

  abstract readonly name: string;
  abstract readonly displayName: string;
  abstract readonly version: string;
  abstract readonly capabilities: AdapterCapabilities;
  abstract isConfigured(): Promise<boolean>;
  abstract validateCredentials(): Promise<boolean>;
  abstract deploy(capsule: Capsule): Promise<DeploymentResult>;
  abstract undeploy(externalId: string): Promise<void>;
  abstract test(externalId: string, testQuery: string): Promise<string>;
  abstract getStatus(externalId: string): Promise<{
    status: 'active' | 'inactive' | 'error';
    lastUsed?: Date;
    metadata?: Record<string, any>;
  }>;
  abstract getPlatformMetadata(): Promise<PlatformMetadata>;

  /**
   * List all deployments on this platform
   * Default implementation returns empty array
   */
  async listDeployments(): Promise<Array<{
    id: string;
    name: string;
    status: string;
    metadata?: Record<string, any>;
  }>> {
    return [];
  }

  /**
   * Update an existing deployment
   * Default implementation redeploys the capsule
   */
  async update(externalId: string, capsule: Capsule): Promise<DeploymentResult> {
    // Default: undeploy and redeploy
    await this.undeploy(externalId);
    return await this.deploy(capsule);
  }

  /**
   * Get detailed deployment status (alias for getStatus)
   */
  async getDeploymentStatus(externalId: string): Promise<{
    status: 'active' | 'inactive' | 'error';
    lastUsed?: Date;
    metadata?: Record<string, any>;
  }> {
    return await this.getStatus(externalId);
  }

  /**
   * Retry logic wrapper for API calls
   * @param fn - Function to retry
   * @param retries - Number of retries (default from config)
   * @returns Result of the function
   */
  protected async retry<T>(
    fn: () => Promise<T>,
    retries: number = this.config.retries || 3
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;

        // Don't retry on authentication errors
        if (this.isAuthError(error)) {
          throw error;
        }

        // Don't retry on validation errors
        if (this.isValidationError(error)) {
          throw error;
        }

        // Wait before retrying (exponential backoff)
        if (attempt < retries) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
          await this.sleep(delay);
        }
      }
    }

    throw lastError;
  }

  /**
   * Check if error is an authentication error
   */
  protected isAuthError(error: any): boolean {
    return (
      error?.status === 401 ||
      error?.status === 403 ||
      error?.message?.toLowerCase().includes('authentication') ||
      error?.message?.toLowerCase().includes('unauthorized')
    );
  }

  /**
   * Check if error is a validation error
   */
  protected isValidationError(error: any): boolean {
    return (
      error?.status === 400 ||
      error?.message?.toLowerCase().includes('validation') ||
      error?.message?.toLowerCase().includes('invalid')
    );
  }

  /**
   * Sleep for specified milliseconds
   */
  protected sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Validate required configuration
   */
  protected validateConfig(requiredFields: string[]): void {
    for (const field of requiredFields) {
      if (!this.config[field]) {
        throw new Error(`Missing required configuration: ${field}`);
      }
    }
  }
}

/**
 * Adapter factory function type
 */
export type AdapterFactory = (config?: AdapterConfig) => BaseAdapter;

/**
 * Adapter metadata for registration
 */
export interface AdapterMetadata {
  /** Unique adapter name */
  name: string;

  /** Display name for UI */
  displayName: string;

  /** Factory function to create adapter instances */
  factory: AdapterFactory;

  /** Required configuration keys */
  requiredConfig?: string[];

  /** Optional configuration keys */
  optionalConfig?: string[];

  /** Adapter description */
  description?: string;

  /** Documentation URL */
  documentationUrl?: string;
}
