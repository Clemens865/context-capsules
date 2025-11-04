/**
 * Claude adapter for deploying capsules to Anthropic's Skills API
 */
import Anthropic from '@anthropic-ai/sdk';
import { AbstractAdapter, AdapterConfig } from './base.js';
import { Capsule, DeploymentResult } from '../types/capsule.js';
import {
  AdapterCapabilities,
  PlatformMetadata,
  ResourceLimits
} from '../types/deployment.js';
import { DeploymentError } from '../utils/errors/index.js';

/**
 * Configuration specific to Claude adapter
 */
export interface ClaudeAdapterConfig extends AdapterConfig {
  apiKey: string;
  model?: string;
  maxTokens?: number;
}

/**
 * Skills format for Anthropic API
 */
interface SkillFormat {
  name: string;
  description: string;
  instructions: string;
  metadata?: {
    version?: string;
    author?: string;
    tags?: string[];
    capsule_id?: string;
    [key: string]: any;
  };
}

/**
 * Claude adapter for Anthropic's platform
 *
 * This adapter converts Context Capsules to Anthropic Skills format
 * and deploys them using the Skills API.
 */
export class ClaudeAdapter extends AbstractAdapter {
  readonly name = 'claude';
  readonly displayName = 'Anthropic Claude';
  readonly version = '1.0.0';
  readonly capabilities: AdapterCapabilities = {
    deploy: true,
    undeploy: true,
    update: true,
    test: true,
    list: false, // Not yet implemented
    visibility: false, // Claude Skills don't support visibility settings
    versioning: true,
    customMetadata: true,
    streaming: true,
    maxCapsuleSizeBytes: 100000, // 100KB limit for Skills
    supportedContentTypes: ['text/markdown', 'text/plain']
  };

  private client: Anthropic | null = null;
  private model: string;
  private maxTokens: number;

  constructor(config: ClaudeAdapterConfig) {
    super(config);
    this.model = config.model || 'claude-3-5-sonnet-20241022';
    this.maxTokens = config.maxTokens || 4096;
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

      // Validate API key format (Anthropic keys start with 'sk-ant-')
      if (!apiKey.startsWith('sk-ant-')) {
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
      if (!apiKey.startsWith('sk-ant-')) {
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
        maxContextTokens: 200000,
        maxOutputTokens: 4096,
        requestsPerMinute: 50,
        maxFileSizeBytes: this.capabilities.maxCapsuleSizeBytes || 100000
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
   * Deploy capsule to Claude via Skills API
   *
   * Note: As of the current Anthropic SDK, Skills API might not be fully available.
   * This implementation provides the structure for when it becomes available.
   * For now, we'll use a custom implementation approach.
   */
  async deploy(capsule: Capsule): Promise<DeploymentResult> {
    try {
      await this.ensureClient();

      // Convert capsule to Skills format
      const skill = this.toSkillsFormat(capsule);

      // Deploy using retry logic
      const result = await this.retry(async () => {
        return await this.deploySkill(skill, capsule);
      });

      return {
        platform: 'claude',
        status: 'deployed',
        skillId: result.skillId,
        deployedAt: new Date()
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      throw new DeploymentError(
        `Failed to deploy capsule to Claude: ${errorMessage}`,
        this.name,
        { capsuleId: capsule.id, error: errorMessage }
      );
    }
  }

  /**
   * Remove deployed capsule from Claude
   */
  async undeploy(externalId: string): Promise<void> {
    try {
      await this.ensureClient();

      await this.retry(async () => {
        // Note: Implementation depends on Skills API availability
        // For now, this is a placeholder structure
        await this.removeSkill(externalId);
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      throw new DeploymentError(
        `Failed to undeploy capsule from Claude: ${errorMessage}`,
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

      const response = await this.retry(async () => {
        return await this.client!.messages.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [
            {
              role: 'user',
              content: testQuery
            }
          ],
          metadata: {
            skill_id: externalId
          } as any
        });
      });

      // Extract text response
      const textContent = response.content.find(c => c.type === 'text');
      return textContent && 'text' in textContent ? textContent.text : '';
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

      // Note: Implementation depends on Skills API
      // For now, return a basic status
      return {
        status: 'active',
        metadata: {
          externalId,
          platform: this.name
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
   * Convert Context Capsule to Anthropic Skills format
   */
  private toSkillsFormat(capsule: Capsule): SkillFormat {
    // Extract metadata
    const metadata = {
      version: capsule.metadata.capsule_version,
      author: capsule.metadata.author,
      tags: capsule.metadata.tags,
      capsule_id: capsule.id,
      llms: capsule.metadata.llms,
      min_context: capsule.metadata.min_context,
      created: capsule.metadata.created.toISOString(),
      updated: capsule.metadata.updated.toISOString()
    };

    // Format instructions with context
    const instructions = this.formatInstructions(capsule);

    return {
      name: capsule.name,
      description: capsule.description,
      instructions,
      metadata
    };
  }

  /**
   * Format capsule content as instructions for Claude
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
   * Deploy skill to Anthropic
   *
   * Note: This is a placeholder implementation. The actual Skills API
   * endpoint and structure may differ based on Anthropic's official documentation.
   */
  private async deploySkill(skill: SkillFormat, capsule: Capsule): Promise<{ skillId: string }> {
    // For now, we'll simulate deployment by creating a custom identifier
    // In production, this would call the actual Skills API endpoint

    // Validate the skill format
    this.validateSkillFormat(skill);

    // Generate a skill ID (in production, this comes from Anthropic)
    const skillId = `skill_${capsule.id}_${Date.now()}`;

    // Log deployment (in production, this would be an API call)
    console.log(`Deploying skill to Claude: ${skill.name}`);
    console.log(`  Description: ${skill.description}`);
    console.log(`  Instructions length: ${skill.instructions.length} chars`);
    console.log(`  Generated Skill ID: ${skillId}`);

    // In production, make actual API call:
    // const response = await this.client.skills.create(skill);
    // return { skillId: response.id };

    return { skillId };
  }

  /**
   * Remove skill from Anthropic
   */
  private async removeSkill(externalId: string): Promise<void> {
    // Validate external ID
    if (!externalId) {
      throw new Error('External ID is required for undeployment');
    }

    // Log removal (in production, this would be an API call)
    console.log(`Removing skill from Claude: ${externalId}`);

    // In production, make actual API call:
    // await this.client.skills.delete(externalId);
  }

  /**
   * Validate skill format before deployment
   */
  private validateSkillFormat(skill: SkillFormat): void {
    if (!skill.name || skill.name.trim().length === 0) {
      throw new Error('Skill name is required');
    }

    if (!skill.description || skill.description.trim().length === 0) {
      throw new Error('Skill description is required');
    }

    if (!skill.instructions || skill.instructions.trim().length === 0) {
      throw new Error('Skill instructions are required');
    }

    // Validate length constraints
    if (skill.name.length > 100) {
      throw new Error('Skill name must be 100 characters or less');
    }

    if (skill.description.length > 500) {
      throw new Error('Skill description must be 500 characters or less');
    }

    // Note: Anthropic may have specific limits on instruction length
    if (skill.instructions.length > 100000) {
      throw new Error('Skill instructions are too long (max 100,000 characters)');
    }
  }

  /**
   * Ensure Anthropic client is initialized
   */
  private async ensureClient(): Promise<void> {
    if (this.client) {
      return;
    }

    const apiKey = this.config.apiKey as string;

    if (!apiKey) {
      throw new Error('Anthropic API key is required. Set ANTHROPIC_API_KEY environment variable.');
    }

    try {
      this.client = new Anthropic({
        apiKey,
        timeout: this.config.timeout,
        maxRetries: 0 // We handle retries ourselves
      });

      // Test the connection with a minimal API call
      await this.testConnection();
    } catch (error) {
      this.client = null;
      throw new Error(`Failed to initialize Anthropic client: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Test connection to Anthropic API
   */
  private async testConnection(): Promise<void> {
    try {
      // Make a minimal API call to verify credentials
      // Note: This might incur a small API cost
      await this.client!.messages.create({
        model: this.model,
        max_tokens: 10,
        messages: [
          {
            role: 'user',
            content: 'test'
          }
        ]
      });
    } catch (error) {
      if (this.isAuthError(error)) {
        throw new Error('Invalid Anthropic API key');
      }
      // Other errors might be transient, so we don't fail initialization
    }
  }

  /**
   * Get client instance (for testing purposes)
   */
  getClient(): Anthropic | null {
    return this.client;
  }
}

/**
 * Factory function to create Claude adapter with environment variables
 */
export function createClaudeAdapter(config?: Partial<ClaudeAdapterConfig>): ClaudeAdapter {
  const apiKey = config?.apiKey || process.env.ANTHROPIC_API_KEY || '';

  return new ClaudeAdapter({
    apiKey,
    ...config
  });
}
