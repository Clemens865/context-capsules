import type { Capsule } from '../types/capsule.js';

/**
 * Ollama configuration interface
 */
export interface OllamaConfig {
  baseUrl: string;
  model: string;
  contextWindow?: number;
  temperature?: number;
  topP?: number;
  seed?: number;
}

/**
 * Ollama model information
 */
export interface OllamaModel {
  name: string;
  modified_at: string;
  size: number;
  digest: string;
  details?: {
    format?: string;
    family?: string;
    parameter_size?: string;
    quantization_level?: string;
  };
}

/**
 * Ollama Adapter for deploying capsules to local Ollama installation
 * Handles conversion of capsules to system prompts and local model integration
 */
export class OllamaAdapter {
  private config: OllamaConfig;
  private isAvailable: boolean = false;

  constructor(config?: Partial<OllamaConfig>) {
    this.config = {
      baseUrl: config?.baseUrl || 'http://localhost:11434',
      model: config?.model || 'llama2',
      contextWindow: config?.contextWindow || 4096,
      temperature: config?.temperature || 0.7,
      topP: config?.topP || 0.9,
      seed: config?.seed,
    };
  }

  /**
   * Detect if Ollama is installed and running locally
   */
  public async detectOllama(): Promise<{
    available: boolean;
    version?: string;
    message: string;
  }> {
    try {
      const response = await fetch(`${this.config.baseUrl}/api/version`);

      if (response.ok) {
        const data = await response.json() as { version?: string };
        this.isAvailable = true;
        return {
          available: true,
          version: data.version,
          message: `Ollama detected at ${this.config.baseUrl} (version: ${data.version})`,
        };
      }

      this.isAvailable = false;
      return {
        available: false,
        message: 'Ollama service responded but version check failed',
      };
    } catch (error) {
      this.isAvailable = false;
      return {
        available: false,
        message: `Ollama not detected at ${this.config.baseUrl}. Please ensure Ollama is installed and running.`,
      };
    }
  }

  /**
   * Get list of available models
   */
  public async listModels(): Promise<{
    success: boolean;
    models?: OllamaModel[];
    message: string;
  }> {
    if (!this.isAvailable) {
      const detection = await this.detectOllama();
      if (!detection.available) {
        return {
          success: false,
          message: detection.message,
        };
      }
    }

    try {
      const response = await fetch(`${this.config.baseUrl}/api/tags`);

      if (!response.ok) {
        return {
          success: false,
          message: `Failed to fetch models: ${response.statusText}`,
        };
      }

      const data = await response.json() as { models: OllamaModel[] };
      return {
        success: true,
        models: data.models,
        message: `Found ${data.models.length} available models`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to list models: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Convert capsule to Ollama system prompt format
   */
  public convertToSystemPrompt(capsule: Capsule): string {
    const sections: string[] = [];

    // Add core identity
    sections.push(`You are ${capsule.metadata.name}.`);

    if (capsule.metadata.description) {
      sections.push(`\n${capsule.metadata.description}`);
    }

    // Add the main content (markdown body with instructions)
    if (capsule.content) {
      sections.push('\n## Instructions and Context');
      sections.push(capsule.content);
    }

    // Add category context if available
    if (capsule.metadata.category) {
      sections.push(`\n## Category: ${capsule.metadata.category}`);
    }

    // Add tags for additional context
    if (capsule.metadata.tags && capsule.metadata.tags.length > 0) {
      sections.push(`\n## Tags: ${capsule.metadata.tags.join(', ')}`);
    }

    const fullPrompt = sections.join('\n');

    // Handle context size limitations
    if (this.config.contextWindow && fullPrompt.length > this.config.contextWindow) {
      console.warn(`System prompt exceeds context window (${fullPrompt.length} > ${this.config.contextWindow}). Truncating...`);
      return fullPrompt.substring(0, this.config.contextWindow - 100) + '\n\n[Content truncated to fit context window]';
    }

    return fullPrompt;
  }

  /**
   * Deploy capsule to Ollama as a model configuration
   */
  public async deploy(capsule: Capsule): Promise<{
    success: boolean;
    modelName?: string;
    message: string;
    systemPrompt?: string;
  }> {
    const detection = await this.detectOllama();
    if (!detection.available) {
      return {
        success: false,
        message: detection.message,
      };
    }

    try {
      const systemPrompt = this.convertToSystemPrompt(capsule);
      const modelName = `${capsule.metadata.name.toLowerCase().replace(/\s+/g, '-')}-${capsule.metadata.version}`;

      // Create a Modelfile for the capsule
      const modelfile = this.generateModelfile(systemPrompt);

      // Deploy the model using Ollama API
      const response = await fetch(`${this.config.baseUrl}/api/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: modelName,
          modelfile: modelfile,
          stream: false,
        }),
      });

      if (!response.ok) {
        return {
          success: false,
          message: `Failed to deploy capsule: ${response.statusText}`,
        };
      }

      return {
        success: true,
        modelName,
        systemPrompt,
        message: `Capsule deployed successfully as model: ${modelName}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to deploy capsule: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Generate Ollama Modelfile from system prompt
   */
  private generateModelfile(systemPrompt: string): string {
    const lines: string[] = [];

    lines.push(`FROM ${this.config.model}`);
    lines.push(`SYSTEM """${systemPrompt}"""`);

    if (this.config.temperature !== undefined) {
      lines.push(`PARAMETER temperature ${this.config.temperature}`);
    }

    if (this.config.topP !== undefined) {
      lines.push(`PARAMETER top_p ${this.config.topP}`);
    }

    if (this.config.seed !== undefined) {
      lines.push(`PARAMETER seed ${this.config.seed}`);
    }

    if (this.config.contextWindow !== undefined) {
      lines.push(`PARAMETER num_ctx ${this.config.contextWindow}`);
    }

    return lines.join('\n');
  }

  /**
   * Test a deployed capsule model
   */
  public async testModel(modelName: string, testPrompt: string = 'Hello, can you introduce yourself?'): Promise<{
    success: boolean;
    response?: string;
    message: string;
  }> {
    if (!this.isAvailable) {
      const detection = await this.detectOllama();
      if (!detection.available) {
        return {
          success: false,
          message: detection.message,
        };
      }
    }

    try {
      const response = await fetch(`${this.config.baseUrl}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelName,
          prompt: testPrompt,
          stream: false,
        }),
      });

      if (!response.ok) {
        return {
          success: false,
          message: `Failed to test model: ${response.statusText}`,
        };
      }

      const data = await response.json() as { response?: string };
      return {
        success: true,
        response: data.response,
        message: 'Model test successful',
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to test model: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Delete a deployed capsule model
   */
  public async deleteModel(modelName: string): Promise<{
    success: boolean;
    message: string;
  }> {
    if (!this.isAvailable) {
      const detection = await this.detectOllama();
      if (!detection.available) {
        return {
          success: false,
          message: detection.message,
        };
      }
    }

    try {
      const response = await fetch(`${this.config.baseUrl}/api/delete`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: modelName,
        }),
      });

      if (!response.ok) {
        return {
          success: false,
          message: `Failed to delete model: ${response.statusText}`,
        };
      }

      return {
        success: true,
        message: `Model ${modelName} deleted successfully`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to delete model: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Get current configuration
   */
  public getConfig(): OllamaConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  public updateConfig(config: Partial<OllamaConfig>): void {
    this.config = { ...this.config, ...config };
    this.isAvailable = false; // Reset availability check
  }
}

/**
 * Factory function to create Ollama adapter
 */
export function createOllamaAdapter(config?: Partial<OllamaConfig>): OllamaAdapter {
  return new OllamaAdapter(config);
}

export default OllamaAdapter;
