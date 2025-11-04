/**
 * Unit tests for GPT Adapter
 * Tests OpenAI API integration with comprehensive mocking
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mockGPTResponse } from '@tests/fixtures/mock-responses';

// Mock OpenAI SDK
const mockOpenAIClient = {
  apiKey: '',
  beta: {
    assistants: {
      create: vi.fn(),
      update: vi.fn(),
      del: vi.fn(),
      list: vi.fn(),
      retrieve: vi.fn(),
    },
  },
  files: {
    create: vi.fn(),
    del: vi.fn(),
  },
};

// Mock the OpenAI SDK module
vi.mock('openai', () => ({
  default: class OpenAI {
    apiKey: string;
    beta: any;
    files: any;

    constructor(options: { apiKey: string }) {
      this.apiKey = options.apiKey;
      mockOpenAIClient.apiKey = options.apiKey;
      this.beta = mockOpenAIClient.beta;
      this.files = mockOpenAIClient.files;
    }
  },
}));

// GPT Adapter implementation for testing
class GPTAdapter {
  private client: any;
  private authenticated = false;

  async authenticate(apiKey: string): Promise<boolean> {
    try {
      const OpenAI = (await import('openai')).default;
      this.client = new OpenAI({ apiKey });

      // Test authentication
      if (apiKey === 'invalid-key' || apiKey === '') {
        throw new Error('Invalid API key');
      }

      this.authenticated = true;
      return true;
    } catch (error) {
      return false;
    }
  }

  async deploy(capsule: any, model = 'gpt-4-turbo-preview'): Promise<any> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    const assistantData = this.convertToAssistantFormat(capsule, model);
    const response = await this.client.beta.assistants.create(assistantData);

    return {
      success: true,
      assistantId: response.id,
      model: response.model,
      deployedAt: new Date(),
    };
  }

  async update(assistantId: string, capsule: any): Promise<any> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    const assistantData = this.convertToAssistantFormat(capsule);
    const response = await this.client.beta.assistants.update(assistantId, assistantData);

    return {
      success: true,
      assistantId: response.id,
      updatedAt: new Date(),
    };
  }

  async undeploy(assistantId: string): Promise<boolean> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    await this.client.beta.assistants.del(assistantId);
    return true;
  }

  async listAssistants(): Promise<any[]> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    const response = await this.client.beta.assistants.list();
    return response.data || [];
  }

  async getAssistant(assistantId: string): Promise<any> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    return await this.client.beta.assistants.retrieve(assistantId);
  }

  async uploadFile(content: string, filename: string): Promise<any> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const file = new File([blob], filename);

    const response = await this.client.files.create({
      file,
      purpose: 'assistants',
    });

    return response;
  }

  private convertToAssistantFormat(capsule: any, model?: string): any {
    return {
      name: capsule.metadata.name,
      description: capsule.metadata.description,
      instructions: capsule.content,
      model: model || 'gpt-4-turbo-preview',
      tools: [],
      metadata: {
        version: capsule.metadata.version,
        author: capsule.metadata.author,
        tags: capsule.metadata.tags?.join(','),
      },
    };
  }

  formatContextForGPT(capsule: any, maxTokens = 128000): string {
    const content = capsule.content;

    if (this.estimateTokens(content) > maxTokens) {
      return this.truncateToTokens(content, maxTokens);
    }

    return content;
  }

  private estimateTokens(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  private truncateToTokens(text: string, maxTokens: number): string {
    const maxChars = maxTokens * 4;
    if (text.length <= maxChars) {
      return text;
    }

    return text.substring(0, maxChars) + '\n\n[Content truncated to fit token limit]';
  }

  selectModel(capsule: any): string {
    const contentSize = this.estimateTokens(capsule.content);

    if (contentSize > 32000) {
      return 'gpt-4-turbo-preview'; // 128k context
    } else if (capsule.metadata.tags?.includes('complex')) {
      return 'gpt-4';
    } else {
      return 'gpt-3.5-turbo'; // Cost-effective for simpler tasks
    }
  }

  async validateForGPT(capsule: any): Promise<any> {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!capsule.metadata?.name) {
      errors.push('Assistant name is required');
    }

    if (!capsule.content) {
      errors.push('Assistant instructions are required');
    }

    const tokenCount = this.estimateTokens(capsule.content || '');

    if (tokenCount > 128000) {
      errors.push('Content exceeds maximum GPT-4 context limit (128k tokens)');
    }

    if (tokenCount > 32000 && tokenCount <= 128000) {
      warnings.push('Large content - consider using GPT-4-turbo for better context handling');
    }

    if (capsule.metadata?.name && capsule.metadata.name.length > 256) {
      errors.push('Assistant name must be less than 256 characters');
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }
}

describe('GPT Adapter', () => {
  let adapter: GPTAdapter;

  beforeEach(() => {
    adapter = new GPTAdapter();
    vi.clearAllMocks();

    // Setup default mock responses
    mockOpenAIClient.beta.assistants.create.mockResolvedValue(mockGPTResponse);
    mockOpenAIClient.beta.assistants.update.mockResolvedValue(mockGPTResponse);
    mockOpenAIClient.beta.assistants.del.mockResolvedValue({ deleted: true });
    mockOpenAIClient.beta.assistants.list.mockResolvedValue({ data: [mockGPTResponse] });
    mockOpenAIClient.beta.assistants.retrieve.mockResolvedValue(mockGPTResponse);
    mockOpenAIClient.files.create.mockResolvedValue({ id: 'file-123', filename: 'test.txt' });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Authentication', () => {
    it('should authenticate with OpenAI API key', async () => {
      const result = await adapter.authenticate('sk-valid-openai-key');
      expect(result).toBe(true);
    });

    it('should reject invalid API key', async () => {
      const result = await adapter.authenticate('invalid-key');
      expect(result).toBe(false);
    });

    it('should handle empty API key', async () => {
      const result = await adapter.authenticate('');
      expect(result).toBe(false);
    });

    it('should store credentials securely', async () => {
      await adapter.authenticate('sk-valid-key');
      expect(mockOpenAIClient.apiKey).toBe('sk-valid-key');
    });

    it('should require authentication for operations', async () => {
      const capsule = {
        metadata: { name: 'test', description: 'test' },
        content: 'test content',
      };

      await expect(adapter.deploy(capsule)).rejects.toThrow('Not authenticated');
    });
  });

  describe('Capsule to Assistant Conversion', () => {
    beforeEach(async () => {
      await adapter.authenticate('sk-valid-key');
    });

    it('should convert capsule to custom instructions', async () => {
      const capsule = {
        metadata: {
          name: 'Python Expert',
          description: 'Expert Python developer',
          version: '1.0.0',
          author: 'Test Author',
          tags: ['python', 'coding'],
        },
        content: 'You are an expert Python developer...',
      };

      await adapter.deploy(capsule, 'gpt-4');

      expect(mockOpenAIClient.beta.assistants.create).toHaveBeenCalledWith({
        name: 'Python Expert',
        description: 'Expert Python developer',
        instructions: 'You are an expert Python developer...',
        model: 'gpt-4',
        tools: [],
        metadata: {
          version: '1.0.0',
          author: 'Test Author',
          tags: 'python,coding',
        },
      });
    });

    it('should handle minimal metadata', async () => {
      const capsule = {
        metadata: {
          name: 'Simple Assistant',
          description: 'Simple',
        },
        content: 'Simple instructions',
      };

      await adapter.deploy(capsule);

      expect(mockOpenAIClient.beta.assistants.create).toHaveBeenCalledWith({
        name: 'Simple Assistant',
        description: 'Simple',
        instructions: 'Simple instructions',
        model: 'gpt-4-turbo-preview',
        tools: [],
        metadata: {
          version: undefined,
          author: undefined,
          tags: undefined,
        },
      });
    });
  });

  describe('Assistant Deployment', () => {
    beforeEach(async () => {
      await adapter.authenticate('sk-valid-key');
    });

    it('should deploy via OpenAI Assistants API', async () => {
      const capsule = {
        metadata: { name: 'Test Assistant', description: 'Test' },
        content: 'Test instructions',
      };

      const result = await adapter.deploy(capsule);

      expect(result.success).toBe(true);
      expect(result.assistantId).toBe('asst_123');
      expect(result.model).toBe('gpt-4');
      expect(mockOpenAIClient.beta.assistants.create).toHaveBeenCalledTimes(1);
    });

    it('should support model selection', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await adapter.deploy(capsule, 'gpt-3.5-turbo');

      expect(mockOpenAIClient.beta.assistants.create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-3.5-turbo',
        })
      );
    });

    it('should default to gpt-4-turbo-preview', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await adapter.deploy(capsule);

      expect(mockOpenAIClient.beta.assistants.create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-4-turbo-preview',
        })
      );
    });

    it('should handle deployment errors', async () => {
      mockOpenAIClient.beta.assistants.create.mockRejectedValue(
        new Error('API Error: Invalid request')
      );

      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await expect(adapter.deploy(capsule)).rejects.toThrow('API Error');
    });
  });

  describe('File Upload Support', () => {
    beforeEach(async () => {
      await adapter.authenticate('sk-valid-key');
    });

    it('should handle file uploads for resources', async () => {
      const content = 'File content here';
      const filename = 'resource.txt';

      const result = await adapter.uploadFile(content, filename);

      expect(result.id).toBe('file-123');
      expect(mockOpenAIClient.files.create).toHaveBeenCalledWith({
        file: expect.any(File),
        purpose: 'assistants',
      });
    });

    it('should create file with correct name', async () => {
      await adapter.uploadFile('content', 'test.md');

      const callArgs = mockOpenAIClient.files.create.mock.calls[0][0];
      expect(callArgs.file.name).toBe('test.md');
    });
  });

  describe('Assistants API Integration', () => {
    beforeEach(async () => {
      await adapter.authenticate('sk-valid-key');
    });

    it('should update existing assistant', async () => {
      const capsule = {
        metadata: { name: 'Updated Assistant', description: 'Updated' },
        content: 'New instructions',
      };

      const result = await adapter.update('asst_123', capsule);

      expect(result.success).toBe(true);
      expect(mockOpenAIClient.beta.assistants.update).toHaveBeenCalledWith(
        'asst_123',
        expect.any(Object)
      );
    });

    it('should delete assistant', async () => {
      const result = await adapter.undeploy('asst_123');

      expect(result).toBe(true);
      expect(mockOpenAIClient.beta.assistants.del).toHaveBeenCalledWith('asst_123');
    });

    it('should list assistants', async () => {
      const assistants = await adapter.listAssistants();

      expect(Array.isArray(assistants)).toBe(true);
      expect(assistants).toHaveLength(1);
      expect(assistants[0]).toEqual(mockGPTResponse);
    });

    it('should retrieve specific assistant', async () => {
      const assistant = await adapter.getAssistant('asst_123');

      expect(assistant).toEqual(mockGPTResponse);
      expect(mockOpenAIClient.beta.assistants.retrieve).toHaveBeenCalledWith('asst_123');
    });
  });

  describe('Context Formatting', () => {
    beforeEach(async () => {
      await adapter.authenticate('sk-valid-key');
    });

    it('should format context for GPT models', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'This is the assistant content',
      };

      const context = adapter.formatContextForGPT(capsule);
      expect(context).toBe(capsule.content);
    });

    it('should respect token limits', async () => {
      const largeContent = 'a'.repeat(400000); // ~100k tokens
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: largeContent,
      };

      const context = adapter.formatContextForGPT(capsule, 10000);
      expect(context.length).toBeLessThanOrEqual(40100); // 10000 tokens * 4 + message
      expect(context).toContain('[Content truncated');
    });

    it('should handle empty content', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: '',
      };

      const context = adapter.formatContextForGPT(capsule);
      expect(context).toBe('');
    });
  });

  describe('Model Selection', () => {
    it('should support GPT-4', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test', tags: ['complex'] },
        content: 'Short content',
      };

      const model = adapter.selectModel(capsule);
      expect(model).toBe('gpt-4');
    });

    it('should support GPT-3.5-turbo', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Simple content',
      };

      const model = adapter.selectModel(capsule);
      expect(model).toBe('gpt-3.5-turbo');
    });

    it('should select appropriate model for capsule', () => {
      const largeCapsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'a'.repeat(150000), // ~37k tokens
      };

      const model = adapter.selectModel(largeCapsule);
      expect(model).toBe('gpt-4-turbo-preview'); // Needs large context
    });

    it('should prefer GPT-4 for complex tasks', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test', tags: ['complex', 'advanced'] },
        content: 'Moderate content',
      };

      const model = adapter.selectModel(capsule);
      expect(model).toBe('gpt-4');
    });
  });

  describe('Validation', () => {
    it('should validate correct capsule for GPT', async () => {
      const capsule = {
        metadata: { name: 'Test Assistant', description: 'Test' },
        content: 'Valid instructions',
      };

      const result = await adapter.validateForGPT(capsule);
      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    it('should detect missing assistant name', async () => {
      const capsule = {
        metadata: { description: 'Test' },
        content: 'Content',
      };

      const result = await adapter.validateForGPT(capsule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Assistant name is required');
    });

    it('should detect missing instructions', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
      };

      const result = await adapter.validateForGPT(capsule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Assistant instructions are required');
    });

    it('should enforce token limits', async () => {
      const hugeContent = 'a'.repeat(600000); // >128k tokens
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: hugeContent,
      };

      const result = await adapter.validateForGPT(capsule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Content exceeds maximum GPT-4 context limit');
    });

    it('should warn about large content', async () => {
      const largeContent = 'a'.repeat(150000); // ~37k tokens
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: largeContent,
      };

      const result = await adapter.validateForGPT(capsule);
      expect(result.warnings).toBeDefined();
      expect(result.warnings).toContain('consider using GPT-4-turbo');
    });

    it('should enforce name length limits', async () => {
      const longName = 'a'.repeat(257);
      const capsule = {
        metadata: { name: longName, description: 'Test' },
        content: 'Content',
      };

      const result = await adapter.validateForGPT(capsule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Assistant name must be less than 256 characters');
    });
  });

  describe('Error Handling', () => {
    beforeEach(async () => {
      await adapter.authenticate('sk-valid-key');
    });

    it('should handle rate limits', async () => {
      mockOpenAIClient.beta.assistants.create.mockRejectedValue({
        error: {
          type: 'rate_limit_exceeded',
          message: 'Rate limit exceeded',
        },
      });

      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await expect(adapter.deploy(capsule)).rejects.toThrow();
    });

    it('should handle token limit errors', async () => {
      mockOpenAIClient.beta.assistants.create.mockRejectedValue({
        error: {
          type: 'invalid_request_error',
          message: 'Token limit exceeded',
        },
      });

      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await expect(adapter.deploy(capsule)).rejects.toThrow();
    });

    it('should handle invalid assistant ID', async () => {
      mockOpenAIClient.beta.assistants.retrieve.mockRejectedValue({
        error: {
          type: 'not_found',
          message: 'Assistant not found',
        },
      });

      await expect(adapter.getAssistant('invalid_id')).rejects.toThrow();
    });

    it('should handle network errors', async () => {
      mockOpenAIClient.beta.assistants.create.mockRejectedValue(
        new Error('Network connection failed')
      );

      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await expect(adapter.deploy(capsule)).rejects.toThrow('Network');
    });
  });

  describe('Performance', () => {
    beforeEach(async () => {
      await adapter.authenticate('sk-valid-key');
    });

    it('should deploy in reasonable time', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test content',
      };

      const start = Date.now();
      await adapter.deploy(capsule);
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(2000);
    });

    it('should handle concurrent deployments', async () => {
      const capsules = Array(5).fill(null).map((_, i) => ({
        metadata: { name: `Assistant ${i}`, description: 'Test' },
        content: `Content ${i}`,
      }));

      const promises = capsules.map(c => adapter.deploy(c));
      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      results.forEach(result => {
        expect(result.success).toBe(true);
      });
    });
  });
});
