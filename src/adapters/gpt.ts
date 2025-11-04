/**
 * GPT adapter for deploying capsules to OpenAI's platform
 */
import OpenAI from 'openai';
import { AbstractAdapter, AdapterConfig } from './base.js';
import { Capsule, DeploymentResult } from '../types/capsule.js';
import {
  AdapterCapabilities,
  PlatformMetadata,
  ResourceLimits
} from '../types/deployment.js';
import { DeploymentError } from '../utils/errors/index.js';

/**
 * Configuration specific to GPT adapter
 */
export interface GPTAdapterConfig extends AdapterConfig {
  apiKey: string;
  model?: string;
  organization?: string;
  maxTokens?: number;
  deploymentMethod?: 'assistant' | 'fine-tune';
}

/**
 * Assistant format for OpenAI API
 */
interface AssistantFormat {
  name: string;
  description: string;
  instructions: string;
  model: string;
  tools?: Array<any>;
  metadata?: Record<string, any>;
}

/**
 * GPT adapter for OpenAI's platform
 *
 * This adapter converts Context Capsules to OpenAI Assistants format
 * and deploys them using the Assistants API.
 */
export class GPTAdapter extends AbstractAdapter {
  readonly name = 'gpt';
  readonly displayName = 'OpenAI GPT';
  readonly version = '1.0.0';
  readonly capabilities: AdapterCapabilities = {
    deploy: true,
    undeploy: true,
    update: true,
    test: true,
    list: true,
    visibility: false, // OpenAI Assistants don't support public visibility
    versioning: true,
    customMetadata: true,
    streaming: true,
    maxCapsuleSizeBytes: 256000, // 256KB limit for instructions
    supportedContentTypes: ['text/markdown', 'text/plain']
  };

  private client: OpenAI | null = null;
  private model: string;
  private maxTokens: number;
  private organization?: string;
  private deploymentMethod: 'assistant' | 'fine-tune';

  constructor(config: GPTAdapterConfig) {
    super(config);
    this.model = config.model || 'gpt-4-turbo-preview';
    this.maxTokens = config.maxTokens || 4096;
    this.organization = config.organization;
    this.deploymentMethod = config.deploymentMethod || 'assistant';
  }

  /**
   * Check if adapter is configured with valid API key
   */
  async isConfigured(): Promise<boolean> {
    try {
      const apiKey = this.config.apiKey as string;

      if (!apiKey) {
        return false;
      }

      // Validate API key format (OpenAI keys start with 'sk-')
      if (!apiKey.startsWith('sk-')) {
        return false;
      }

      // Initialize client and test connection
      await this.ensureClient();

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Validate credentials and connection
   */
  async validateCredentials(): Promise<boolean> {
    try {
      const apiKey = this.config.apiKey as string;

      if (!apiKey) {
        return false;
      }

      // Validate API key format
      if (!apiKey.startsWith('sk-')) {
        return false;
      }

      // Initialize client and test connection
      await this.ensureClient();

      // Make a test API call
      await this.testConnection();

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get platform metadata
   */
  async getPlatformMetadata(): Promise<PlatformMetadata> {
    try {
      await this.ensureClient();

      const limits: ResourceLimits = {
        maxContextTokens: 128000, // GPT-4 Turbo context window
        maxOutputTokens: 4096,
        requestsPerMinute: 500,
        maxFileSizeBytes: this.capabilities.maxCapsuleSizeBytes || 256000
      };

      return {
        name: this.name,
        displayName: this.displayName,
        version: this.version,
        status: 'operational',
        capabilities: this.capabilities,
        limits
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
   * Deploy capsule to OpenAI via Assistants API
   */
  async deploy(capsule: Capsule): Promise<DeploymentResult> {
    try {
      await this.ensureClient();

      if (this.deploymentMethod === 'fine-tune') {
        return await this.deployViaFineTune(capsule);
      }

      // Convert capsule to Assistant format
      const assistant = this.toAssistantFormat(capsule);

      // Deploy using retry logic
      const result = await this.retry(async () => {
        return await this.deployAssistant(assistant, capsule);
      });

      return {
        platform: 'gpt',
        status: 'deployed',
        skillId: result.assistantId,
        deployedAt: new Date(),
        metadata: {
          model: this.model,
          deploymentMethod: this.deploymentMethod
        }
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      throw new DeploymentError(
        `Failed to deploy capsule to OpenAI: ${errorMessage}`,
        this.name,
        { capsuleId: capsule.id, error: errorMessage }
      );
    }
  }

  /**
   * Remove deployed capsule from OpenAI
   */
  async undeploy(externalId: string): Promise<void> {
    try {
      await this.ensureClient();

      await this.retry(async () => {
        if (!this.client) {
          throw new Error('OpenAI client not initialized');
        }

        // Delete the assistant
        await this.client.beta.assistants.del(externalId);
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      throw new DeploymentError(
        `Failed to undeploy capsule from OpenAI: ${errorMessage}`,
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
      await this.ensureClient();

      if (!this.client) {
        throw new Error('OpenAI client not initialized');
      }

      const response = await this.retry(async () => {
        // Create a thread
        const thread = await this.client!.beta.threads.create();

        // Add a message to the thread
        await this.client!.beta.threads.messages.create(thread.id, {
          role: 'user',
          content: testQuery
        });

        // Run the assistant
        const run = await this.client!.beta.threads.runs.create(thread.id, {
          assistant_id: externalId
        });

        // Wait for completion
        let runStatus = await this.client!.beta.threads.runs.retrieve(
          thread.id,
          run.id
        );

        // Poll for completion (max 30 seconds)
        const maxAttempts = 30;
        let attempts = 0;

        while (runStatus.status === 'queued' || runStatus.status === 'in_progress') {
          if (attempts >= maxAttempts) {
            throw new Error('Test timeout: Assistant did not respond in time');
          }

          await this.sleep(1000);
          runStatus = await this.client!.beta.threads.runs.retrieve(
            thread.id,
            run.id
          );
          attempts++;
        }

        if (runStatus.status !== 'completed') {
          throw new Error(`Assistant run failed with status: ${runStatus.status}`);
        }

        // Get the messages
        const messages = await this.client!.beta.threads.messages.list(thread.id);

        // Return the assistant's response
        const assistantMessage = messages.data.find(m => m.role === 'assistant');
        if (!assistantMessage) {
          throw new Error('No response from assistant');
        }

        const textContent = assistantMessage.content.find(c => c.type === 'text');
        return textContent && 'text' in textContent ? textContent.text.value : '';
      });

      return response;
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
      await this.ensureClient();

      if (!this.client) {
        throw new Error('OpenAI client not initialized');
      }

      // Retrieve the assistant
      const assistant = await this.client.beta.assistants.retrieve(externalId);

      return {
        status: 'active',
        metadata: {
          externalId,
          platform: this.name,
          model: assistant.model,
          name: assistant.name,
          created: new Date(assistant.created_at * 1000)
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
   * Convert Context Capsule to OpenAI Assistant format
   */
  private toAssistantFormat(capsule: Capsule): AssistantFormat {
    // Extract metadata
    const metadata: Record<string, any> = {
      capsule_version: capsule.metadata.capsule_version,
      author: capsule.metadata.author,
      capsule_id: capsule.id,
      created: capsule.metadata.created.toISOString(),
      updated: capsule.metadata.updated.toISOString()
    };

    // Add tags (limited to string values for OpenAI metadata)
    if (capsule.metadata.tags && capsule.metadata.tags.length > 0) {
      metadata.tags = capsule.metadata.tags.join(',');
    }

    if (capsule.metadata.category) {
      metadata.category = capsule.metadata.category;
    }

    // Format instructions with context
    const instructions = this.formatInstructions(capsule);

    return {
      name: capsule.name,
      description: capsule.description,
      instructions,
      model: this.model,
      metadata
    };
  }

  /**
   * Format capsule content as instructions for GPT
   */
  private formatInstructions(capsule: Capsule): string {
    // Parse the content to remove YAML frontmatter if present
    const content = capsule.content;

    // Remove frontmatter delimiter if present
    const contentWithoutFrontmatter = content.replace(/^---\n[\s\S]*?\n---\n/, '');

    // Create comprehensive instructions
    const instructions = `# ${capsule.name}

${capsule.description}

## Expertise Context

${contentWithoutFrontmatter}

## Metadata

- **Version**: ${capsule.metadata.capsule_version}
- **Author**: ${capsule.metadata.author || 'Unknown'}
- **Created**: ${capsule.metadata.created.toISOString()}
- **Last Updated**: ${capsule.metadata.updated.toISOString()}
${capsule.metadata.tags && capsule.metadata.tags.length > 0 ? `- **Tags**: ${capsule.metadata.tags.join(', ')}` : ''}
${capsule.metadata.category ? `- **Category**: ${capsule.metadata.category}` : ''}

## Usage Instructions

Apply this expertise when responding to relevant queries. Use the knowledge and best practices
defined above to provide accurate, helpful, and context-aware responses.`;

    return instructions;
  }

  /**
   * Deploy assistant to OpenAI
   */
  private async deployAssistant(
    assistant: AssistantFormat,
    capsule: Capsule
  ): Promise<{ assistantId: string }> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    // Validate the assistant format
    this.validateAssistantFormat(assistant);

    // Create the assistant via API
    const createdAssistant = await this.client.beta.assistants.create({
      name: assistant.name,
      description: assistant.description,
      instructions: assistant.instructions,
      model: assistant.model,
      tools: assistant.tools || [],
      metadata: assistant.metadata || {}
    });

    console.log(`Deploying assistant to OpenAI: ${assistant.name}`);
    console.log(`  Description: ${assistant.description}`);
    console.log(`  Instructions length: ${assistant.instructions.length} chars`);
    console.log(`  Assistant ID: ${createdAssistant.id}`);

    return { assistantId: createdAssistant.id };
  }

  /**
   * Deploy via fine-tuning (alternative deployment method)
   */
  private async deployViaFineTune(capsule: Capsule): Promise<DeploymentResult> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    // For fine-tuning, we need to prepare training data
    // This is a placeholder - actual implementation would require
    // converting capsule content to JSONL format with training examples
    throw new Error('Fine-tuning deployment method is not yet implemented');
  }

  /**
   * Validate assistant format before deployment
   */
  private validateAssistantFormat(assistant: AssistantFormat): void {
    if (!assistant.name || assistant.name.trim().length === 0) {
      throw new Error('Assistant name is required');
    }

    if (!assistant.description || assistant.description.trim().length === 0) {
      throw new Error('Assistant description is required');
    }

    if (!assistant.instructions || assistant.instructions.trim().length === 0) {
      throw new Error('Assistant instructions are required');
    }

    // Validate length constraints
    if (assistant.name.length > 256) {
      throw new Error('Assistant name must be 256 characters or less');
    }

    if (assistant.description.length > 512) {
      throw new Error('Assistant description must be 512 characters or less');
    }

    // OpenAI has limits on instruction length
    if (assistant.instructions.length > 256000) {
      throw new Error('Assistant instructions are too long (max 256,000 characters)');
    }

    // Validate model
    const validModels = [
      'gpt-4-turbo-preview',
      'gpt-4-turbo',
      'gpt-4',
      'gpt-3.5-turbo',
      'gpt-4o',
      'gpt-4o-mini'
    ];

    if (!validModels.some(m => assistant.model.startsWith(m))) {
      throw new Error(`Invalid model: ${assistant.model}. Must be one of: ${validModels.join(', ')}`);
    }

    // Validate metadata keys (OpenAI has restrictions)
    if (assistant.metadata) {
      const metadataKeys = Object.keys(assistant.metadata);
      if (metadataKeys.length > 16) {
        throw new Error('Assistant metadata can have at most 16 key-value pairs');
      }

      for (const key of metadataKeys) {
        if (key.length > 64) {
          throw new Error('Metadata keys must be 64 characters or less');
        }

        const value = assistant.metadata[key];
        if (typeof value === 'string' && value.length > 512) {
          throw new Error('Metadata values must be 512 characters or less');
        }
      }
    }
  }

  /**
   * Ensure OpenAI client is initialized
   */
  private async ensureClient(): Promise<void> {
    if (this.client) {
      return;
    }

    const apiKey = this.config.apiKey as string;

    if (!apiKey) {
      throw new Error('OpenAI API key is required. Set OPENAI_API_KEY environment variable.');
    }

    try {
      this.client = new OpenAI({
        apiKey,
        organization: this.organization,
        timeout: this.config.timeout,
        maxRetries: 0 // We handle retries ourselves
      });

      // Test the connection with a minimal API call
      await this.testConnection();
    } catch (error) {
      this.client = null;
      throw new Error(`Failed to initialize OpenAI client: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Test connection to OpenAI API
   */
  private async testConnection(): Promise<void> {
    try {
      if (!this.client) {
        throw new Error('OpenAI client not initialized');
      }

      // Make a minimal API call to verify credentials
      await this.client.models.list();
    } catch (error) {
      if (this.isAuthError(error)) {
        throw new Error('Invalid OpenAI API key');
      }
      // Other errors might be transient, so we don't fail initialization
    }
  }

  /**
   * Get client instance (for testing purposes)
   */
  getClient(): OpenAI | null {
    return this.client;
  }
}

/**
 * Factory function to create GPT adapter with environment variables
 */
export function createGPTAdapter(config?: Partial<GPTAdapterConfig>): GPTAdapter {
  const apiKey = config?.apiKey || process.env.OPENAI_API_KEY || '';

  return new GPTAdapter({
    apiKey,
    ...config
  });
}

export default GPTAdapter;
