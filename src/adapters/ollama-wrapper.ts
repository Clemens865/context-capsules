/**
 * Ollama Adapter Wrapper - Implements BaseAdapter interface
 *
 * This wrapper adapts the existing OllamaAdapter to the BaseAdapter interface
 * required by the adapter registry.
 */
import { AbstractAdapter, AdapterConfig } from './base.js';
import { Capsule, DeploymentResult } from '../types/capsule.js';
import {
  AdapterCapabilities,
  PlatformMetadata,
  ResourceLimits
} from '../types/deployment.js';
import { DeploymentError } from '../utils/errors/index.js';
import { OllamaAdapter } from './ollama.js';

/**
 * Configuration specific to Ollama adapter
 */
export interface OllamaAdapterConfig extends AdapterConfig {
  baseUrl?: string;
  model?: string;
  contextWindow?: number;
  temperature?: number;
  topP?: number;
  seed?: number;
}

/**
 * Ollama Adapter Wrapper implementing BaseAdapter
 *
 * Wraps the existing OllamaAdapter class to provide full BaseAdapter compatibility
 */
export class OllamaAdapterWrapper extends AbstractAdapter {
  readonly name = 'ollama';
  readonly displayName = 'Ollama';
  readonly version = '1.0.0';
  readonly capabilities: AdapterCapabilities = {
    deploy: true,
    undeploy: true,
    update: true,
    test: true,
    list: true,
    visibility: false, // Local deployment doesn't have visibility settings
    versioning: true,
    customMetadata: true,
    streaming: true,
    maxCapsuleSizeBytes: 1000000, // 1MB for Ollama system prompts
    supportedContentTypes: ['text/markdown', 'text/plain']
  };

  private ollamaAdapter: OllamaAdapter;
  private deployedModels: Map<string, string> = new Map(); // external ID -> model name

  constructor(config: OllamaAdapterConfig = {}) {
    super(config);

    this.ollamaAdapter = new OllamaAdapter({
      baseUrl: config.baseUrl || 'http://localhost:11434',
      model: config.model || 'llama2',
      contextWindow: config.contextWindow || 4096,
      temperature: config.temperature || 0.7,
      topP: config.topP || 0.9,
      seed: config.seed
    });
  }

  /**
   * Check if adapter is configured (Ollama is running)
   */
  async isConfigured(): Promise<boolean> {
    const result = await this.ollamaAdapter.detectOllama();
    return result.available;
  }

  /**
   * Validate credentials and connection
   */
  async validateCredentials(): Promise<boolean> {
    // Ollama doesn't require credentials, just check if it's available
    const result = await this.ollamaAdapter.detectOllama();
    return result.available;
  }

  /**
   * Get platform metadata
   */
  async getPlatformMetadata(): Promise<PlatformMetadata> {
    try {
      const detection = await this.ollamaAdapter.detectOllama();
      const config = this.ollamaAdapter.getConfig();

      const limits: ResourceLimits = {
        maxContextTokens: config.contextWindow || 4096,
        maxOutputTokens: config.contextWindow || 4096,
        requestsPerMinute: 1000, // Local, no strict limits
        maxFileSizeBytes: this.capabilities.maxCapsuleSizeBytes || 1000000
      };

      return {
        name: this.name,
        displayName: this.displayName,
        version: detection.version || this.version,
        status: detection.available ? 'operational' : 'down',
        capabilities: this.capabilities,
        limits,
        metadata: {
          baseUrl: config.baseUrl,
          defaultModel: config.model
        }
      };
    } catch (error) {
      return {
        name: this.name,
        displayName: this.displayName,
        version: this.version,
        status: 'down',
        capabilities: this.capabilities
      };
    }
  }

  /**
   * Deploy capsule to Ollama as a custom model
   */
  async deploy(capsule: Capsule): Promise<DeploymentResult> {
    try {
      // Check if Ollama is available
      const detection = await this.ollamaAdapter.detectOllama();
      if (!detection.available) {
        throw new Error(detection.message);
      }

      // Deploy the capsule
      const result = await this.retry(async () => {
        return await this.ollamaAdapter.deploy(capsule);
      });

      if (!result.success || !result.modelName) {
        throw new Error(result.message);
      }

      // Store the model name for later reference
      const externalId = result.modelName;
      this.deployedModels.set(externalId, result.modelName);

      return {
        platform: 'ollama',
        status: 'deployed',
        skillId: externalId,
        deployedAt: new Date(),
        metadata: {
          modelName: result.modelName,
          systemPrompt: result.systemPrompt,
          baseUrl: this.ollamaAdapter.getConfig().baseUrl
        }
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      throw new DeploymentError(
        `Failed to deploy capsule to Ollama: ${errorMessage}`,
        this.name,
        { capsuleId: capsule.id, error: errorMessage }
      );
    }
  }

  /**
   * Remove deployed capsule from Ollama
   */
  async undeploy(externalId: string): Promise<void> {
    try {
      const modelName = this.deployedModels.get(externalId) || externalId;

      await this.retry(async () => {
        const result = await this.ollamaAdapter.deleteModel(modelName);
        if (!result.success) {
          throw new Error(result.message);
        }
      });

      // Remove from deployed models map
      this.deployedModels.delete(externalId);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      throw new DeploymentError(
        `Failed to undeploy capsule from Ollama: ${errorMessage}`,
        this.name,
        { externalId, error: errorMessage }
      );
    }
  }

  /**
   * Test deployed capsule with a query
   */
  async test(externalId: string, testQuery: string): Promise<string> {
    try {
      const modelName = this.deployedModels.get(externalId) || externalId;

      const result = await this.retry(async () => {
        return await this.ollamaAdapter.testModel(modelName, testQuery);
      });

      if (!result.success) {
        throw new Error(result.message);
      }

      return result.response || 'No response from model';
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      throw new DeploymentError(
        `Failed to test deployment: ${errorMessage}`,
        this.name,
        { externalId, error: errorMessage }
      );
    }
  }

  /**
   * Get deployment status
   */
  async getStatus(externalId: string): Promise<{
    status: 'active' | 'inactive' | 'error';
    lastUsed?: Date;
    metadata?: Record<string, any>;
  }> {
    try {
      const modelName = this.deployedModels.get(externalId) || externalId;

      // Check if model exists by listing models
      const result = await this.ollamaAdapter.listModels();

      if (!result.success) {
        return {
          status: 'error',
          metadata: {
            error: result.message
          }
        };
      }

      const modelExists = result.models?.some(m => m.name === modelName);

      return {
        status: modelExists ? 'active' : 'inactive',
        metadata: {
          externalId,
          modelName,
          platform: this.name,
          baseUrl: this.ollamaAdapter.getConfig().baseUrl
        }
      };
    } catch (error) {
      return {
        status: 'error',
        metadata: {
          error: error instanceof Error ? error.message : String(error)
        }
      };
    }
  }

  /**
   * List all deployed models in Ollama
   */
  async listDeployments(): Promise<Array<{
    id: string;
    name: string;
    status: string;
    metadata?: Record<string, any>;
  }>> {
    try {
      const result = await this.ollamaAdapter.listModels();

      if (!result.success || !result.models) {
        return [];
      }

      return result.models.map(model => ({
        id: model.name,
        name: model.name,
        status: 'active',
        metadata: {
          size: model.size,
          modified: model.modified_at,
          digest: model.digest,
          details: model.details
        }
      }));
    } catch (error) {
      return [];
    }
  }

  /**
   * Get the underlying Ollama adapter instance
   */
  getOllamaAdapter(): OllamaAdapter {
    return this.ollamaAdapter;
  }

  /**
   * Update Ollama configuration
   */
  updateOllamaConfig(config: Partial<OllamaAdapterConfig>): void {
    this.ollamaAdapter.updateConfig({
      baseUrl: config.baseUrl,
      model: config.model,
      contextWindow: config.contextWindow,
      temperature: config.temperature,
      topP: config.topP,
      seed: config.seed
    });
  }

  /**
   * Get current Ollama configuration
   */
  getOllamaConfig() {
    return this.ollamaAdapter.getConfig();
  }
}

/**
 * Factory function to create Ollama adapter
 */
export function createOllamaAdapter(config?: Partial<OllamaAdapterConfig>): OllamaAdapterWrapper {
  return new OllamaAdapterWrapper(config);
}
