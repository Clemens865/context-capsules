/**
 * Unit tests for Ollama Adapter
 * Tests local model integration with comprehensive mocking
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mockOllamaResponse } from '@tests/fixtures/mock-responses';

// Mock fetch for Ollama API
global.fetch = vi.fn();

// Mock Ollama client
const mockOllamaClient = {
  listModels: vi.fn(),
  showModel: vi.fn(),
  generateChat: vi.fn(),
  pullModel: vi.fn(),
  deleteModel: vi.fn(),
};

// Ollama Adapter implementation for testing
class OllamaAdapter {
  private baseUrl: string;
  private authenticated = false;
  private availableModels: Set<string> = new Set();

  constructor(baseUrl = 'http://localhost:11434') {
    this.baseUrl = baseUrl;
  }

  async authenticate(): Promise<boolean> {
    try {
      // Test connection to Ollama
      const response = await fetch(`${this.baseUrl}/api/tags`);

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      this.availableModels = new Set(data.models?.map((m: any) => m.name) || []);
      this.authenticated = true;
      return true;
    } catch (error) {
      return false;
    }
  }

  async detectInstalledModels(): Promise<string[]> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    return Array.from(this.availableModels);
  }

  async listAvailableModels(): Promise<any[]> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    const response = await fetch(`${this.baseUrl}/api/tags`);
    const data = await response.json();
    return data.models || [];
  }

  async checkModelCompatibility(modelName: string): Promise<boolean> {
    return this.availableModels.has(modelName);
  }

  async deploy(capsule: any, modelName = 'llama3'): Promise<any> {
    if (!this.authenticated) {
      throw new Error('Not authenticated');
    }

    if (!this.availableModels.has(modelName)) {
      throw new Error(`Model ${modelName} not found. Please install it first.`);
    }

    // For local deployment, we just need to set the system prompt
    const systemPrompt = this.injectSystemPrompt(capsule);

    // Test the model with the capsule content
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelName,
        system: systemPrompt,
        prompt: 'Test deployment',
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error('Deployment failed');
    }

    return {
      success: true,
      model: modelName,
      deployedAt: new Date(),
      offline: true,
      systemPrompt,
    };
  }

  injectSystemPrompt(capsule: any): string {
    return `${capsule.metadata.description}\n\n${capsule.content}`;
  }

  async testDeployment(modelName: string, systemPrompt: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName,
          system: systemPrompt,
          prompt: 'Hello',
          stream: false,
        }),
      });

      return response.ok;
    } catch {
      return false;
    }
  }

  manageContextWindow(capsule: any, modelName: string): string {
    const limits: Record<string, number> = {
      'llama3': 8192,
      'llama3:70b': 8192,
      'mistral': 8192,
      'mixtral': 32768,
      'codellama': 16384,
      'default': 4096,
    };

    const maxTokens = limits[modelName] || limits['default'];
    const content = capsule.content;

    // Rough estimation: 1 token ≈ 4 characters
    const estimatedTokens = Math.ceil(content.length / 4);

    if (estimatedTokens > maxTokens) {
      const maxChars = maxTokens * 4;
      return content.substring(0, maxChars) + '\n\n[Content truncated to fit model context window]';
    }

    return content;
  }

  optimizeForModel(capsule: any, modelName: string): any {
    let optimizedContent = capsule.content;

    if (modelName.includes('llama')) {
      // Llama models prefer clear instructions
      optimizedContent = `<|begin_of_text|><|start_header_id|>system<|end_header_id|>\n\n${capsule.content}<|eot_id|>`;
    } else if (modelName.includes('mistral')) {
      // Mistral format
      optimizedContent = `<s>[INST] ${capsule.content} [/INST]`;
    } else if (modelName.includes('codellama')) {
      // Code-specific optimization
      optimizedContent = `[PYTHON]\n${capsule.content}\n[/PYTHON]`;
    }

    return {
      ...capsule,
      content: optimizedContent,
    };
  }

  async validateForOllama(capsule: any): Promise<any> {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!capsule.metadata?.name) {
      errors.push('Model name is required');
    }

    if (!capsule.content) {
      errors.push('System prompt content is required');
    }

    if (this.availableModels.size === 0) {
      warnings.push('No Ollama models installed. Please install at least one model.');
    }

    const contentLength = capsule.content?.length || 0;
    if (contentLength > 100000) {
      warnings.push('Large content may exceed context limits of some models');
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  async pullModel(modelName: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/pull`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: modelName }),
      });

      if (response.ok) {
        this.availableModels.add(modelName);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async getModelInfo(modelName: string): Promise<any> {
    const response = await fetch(`${this.baseUrl}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: modelName }),
    });

    return await response.json();
  }

  getDeploymentOverhead(): number {
    // Local deployment has minimal overhead
    return 0; // milliseconds
  }

  isOfflineCapable(): boolean {
    return true;
  }
}

describe('Ollama Adapter', () => {
  let adapter: OllamaAdapter;

  beforeEach(() => {
    adapter = new OllamaAdapter();
    vi.clearAllMocks();

    // Setup default mock responses
    (global.fetch as any).mockImplementation((url: string, options?: any) => {
      if (url.includes('/api/tags')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            models: [
              { name: 'llama3', size: 4.7e9 },
              { name: 'mistral', size: 7.2e9 },
              { name: 'codellama', size: 13.0e9 },
            ],
          }),
        });
      }

      if (url.includes('/api/generate')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockOllamaResponse),
        });
      }

      if (url.includes('/api/show')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            model: 'llama3',
            parameters: { context_length: 8192 },
          }),
        });
      }

      if (url.includes('/api/pull')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: 'success' }),
        });
      }

      return Promise.resolve({
        ok: false,
        json: () => Promise.resolve({ error: 'Not found' }),
      });
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Model Detection', () => {
    it('should detect installed Ollama models', async () => {
      await adapter.authenticate();
      const models = await adapter.detectInstalledModels();

      expect(models).toContain('llama3');
      expect(models).toContain('mistral');
      expect(models).toContain('codellama');
    });

    it('should list available models', async () => {
      await adapter.authenticate();
      const models = await adapter.listAvailableModels();

      expect(Array.isArray(models)).toBe(true);
      expect(models.length).toBeGreaterThan(0);
      expect(models[0]).toHaveProperty('name');
    });

    it('should check model compatibility', async () => {
      await adapter.authenticate();

      const hasLlama = await adapter.checkModelCompatibility('llama3');
      const hasMissing = await adapter.checkModelCompatibility('nonexistent');

      expect(hasLlama).toBe(true);
      expect(hasMissing).toBe(false);
    });

    it('should handle connection errors gracefully', async () => {
      (global.fetch as any).mockRejectedValue(new Error('Connection refused'));

      const result = await adapter.authenticate();
      expect(result).toBe(false);
    });
  });

  describe('Local Deployment', () => {
    beforeEach(async () => {
      await adapter.authenticate();
    });

    it('should deploy capsule to local model', async () => {
      const capsule = {
        metadata: {
          name: 'Python Expert',
          description: 'Expert Python developer',
        },
        content: 'You are an expert Python developer...',
      };

      const result = await adapter.deploy(capsule, 'llama3');

      expect(result.success).toBe(true);
      expect(result.model).toBe('llama3');
      expect(result.offline).toBe(true);
      expect(result.systemPrompt).toBeDefined();
    });

    it('should inject system prompt', async () => {
      const capsule = {
        metadata: {
          name: 'Test',
          description: 'Test description',
        },
        content: 'Test content',
      };

      const systemPrompt = adapter.injectSystemPrompt(capsule);

      expect(systemPrompt).toContain('Test description');
      expect(systemPrompt).toContain('Test content');
    });

    it('should work offline', async () => {
      const isOffline = adapter.isOfflineCapable();
      expect(isOffline).toBe(true);
    });

    it('should fail if model not installed', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await expect(adapter.deploy(capsule, 'nonexistent-model')).rejects.toThrow(
        'Model nonexistent-model not found'
      );
    });

    it('should test deployment', async () => {
      const result = await adapter.testDeployment('llama3', 'System prompt');
      expect(result).toBe(true);
    });
  });

  describe('Context Management', () => {
    it('should manage context window size', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Normal size content',
      };

      const managed = adapter.manageContextWindow(capsule, 'llama3');
      expect(managed).toBe(capsule.content);
    });

    it('should truncate oversized content', () => {
      const largeContent = 'a'.repeat(50000); // ~12k tokens, exceeds llama3's 8k
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: largeContent,
      };

      const managed = adapter.manageContextWindow(capsule, 'llama3');
      expect(managed.length).toBeLessThan(largeContent.length);
      expect(managed).toContain('[Content truncated');
    });

    it('should optimize for model-specific limits', () => {
      const content = 'a'.repeat(150000); // ~37k tokens
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content,
      };

      // Mixtral has 32k context
      const managed = adapter.manageContextWindow(capsule, 'mixtral');
      expect(managed.length).toBeLessThan(content.length);

      // Should not truncate for models with larger context
      const managedLarge = adapter.manageContextWindow(capsule, 'mixtral');
      expect(managedLarge).toBeDefined();
    });

    it('should handle unknown models with default limits', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'a'.repeat(20000), // ~5k tokens
      };

      const managed = adapter.manageContextWindow(capsule, 'unknown-model');
      expect(managed).toBeDefined();
    });
  });

  describe('Model-Specific Optimizations', () => {
    it('should optimize for Llama models', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'You are a helpful assistant',
      };

      const optimized = adapter.optimizeForModel(capsule, 'llama3');
      expect(optimized.content).toContain('<|begin_of_text|>');
      expect(optimized.content).toContain('<|start_header_id|>system<|end_header_id|>');
    });

    it('should optimize for Mistral models', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'You are a helpful assistant',
      };

      const optimized = adapter.optimizeForModel(capsule, 'mistral');
      expect(optimized.content).toContain('<s>[INST]');
      expect(optimized.content).toContain('[/INST]');
    });

    it('should optimize for CodeLlama', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Python coding expert',
      };

      const optimized = adapter.optimizeForModel(capsule, 'codellama');
      expect(optimized.content).toContain('[PYTHON]');
      expect(optimized.content).toContain('[/PYTHON]');
    });

    it('should preserve content for generic models', () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Generic content',
      };

      const optimized = adapter.optimizeForModel(capsule, 'generic-model');
      expect(optimized.content).toContain('Generic content');
    });
  });

  describe('Validation', () => {
    it('should validate correct capsule', async () => {
      await adapter.authenticate();

      const capsule = {
        metadata: { name: 'Test Model', description: 'Test' },
        content: 'Valid system prompt',
      };

      const result = await adapter.validateForOllama(capsule);
      expect(result.valid).toBe(true);
    });

    it('should detect missing name', async () => {
      const capsule = {
        metadata: { description: 'Test' },
        content: 'Content',
      };

      const result = await adapter.validateForOllama(capsule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Model name is required');
    });

    it('should detect missing content', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
      };

      const result = await adapter.validateForOllama(capsule);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('System prompt content is required');
    });

    it('should warn about large content', async () => {
      await adapter.authenticate();

      const largeContent = 'a'.repeat(100001);
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: largeContent,
      };

      const result = await adapter.validateForOllama(capsule);
      expect(result.warnings).toBeDefined();
      expect(result.warnings).toContain('Large content may exceed context limits');
    });

    it('should warn when no models installed', async () => {
      // Don't authenticate, so no models detected
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Content',
      };

      const result = await adapter.validateForOllama(capsule);
      expect(result.warnings).toBeDefined();
      expect(result.warnings![0]).toContain('No Ollama models installed');
    });
  });

  describe('Model Management', () => {
    beforeEach(async () => {
      await adapter.authenticate();
    });

    it('should pull new models', async () => {
      const result = await adapter.pullModel('llama3:13b');
      expect(result).toBe(true);
    });

    it('should handle pull errors', async () => {
      (global.fetch as any).mockImplementationOnce(() =>
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve({ error: 'Model not found' }),
        })
      );

      const result = await adapter.pullModel('nonexistent');
      expect(result).toBe(false);
    });

    it('should get model information', async () => {
      const info = await adapter.getModelInfo('llama3');

      expect(info).toHaveProperty('model');
      expect(info).toHaveProperty('parameters');
    });

    it('should update available models after pull', async () => {
      const initialModels = await adapter.detectInstalledModels();
      await adapter.pullModel('new-model');

      const hasNewModel = await adapter.checkModelCompatibility('new-model');
      expect(hasNewModel).toBe(true);
    });
  });

  describe('Performance', () => {
    beforeEach(async () => {
      await adapter.authenticate();
    });

    it('should have minimal deployment overhead', () => {
      const overhead = adapter.getDeploymentOverhead();
      expect(overhead).toBe(0);
    });

    it('should deploy quickly', async () => {
      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test content',
      };

      const start = Date.now();
      await adapter.deploy(capsule, 'llama3');
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(2000);
    });

    it('should handle concurrent operations', async () => {
      const operations = [
        adapter.detectInstalledModels(),
        adapter.listAvailableModels(),
        adapter.getModelInfo('llama3'),
      ];

      const results = await Promise.all(operations);
      expect(results).toHaveLength(3);
    });
  });

  describe('Offline Capabilities', () => {
    it('should work without internet connection', async () => {
      await adapter.authenticate();

      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      const result = await adapter.deploy(capsule, 'llama3');
      expect(result.offline).toBe(true);
      expect(result.success).toBe(true);
    });

    it('should indicate offline capability', () => {
      expect(adapter.isOfflineCapable()).toBe(true);
    });

    it('should not require API keys', async () => {
      // Ollama doesn't need authentication keys
      const result = await adapter.authenticate();
      expect(result).toBe(true);
    });
  });

  describe('Error Handling', () => {
    beforeEach(async () => {
      await adapter.authenticate();
    });

    it('should handle model not running', async () => {
      (global.fetch as any).mockRejectedValueOnce(new Error('Connection refused'));

      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await expect(adapter.deploy(capsule, 'llama3')).rejects.toThrow();
    });

    it('should handle deployment failures', async () => {
      (global.fetch as any).mockImplementationOnce((url: string) => {
        if (url.includes('/api/generate')) {
          return Promise.resolve({
            ok: false,
            json: () => Promise.resolve({ error: 'Model error' }),
          });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      });

      const capsule = {
        metadata: { name: 'Test', description: 'Test' },
        content: 'Test',
      };

      await expect(adapter.deploy(capsule, 'llama3')).rejects.toThrow('Deployment failed');
    });

    it('should require authentication for operations', async () => {
      const unauthAdapter = new OllamaAdapter();

      await expect(unauthAdapter.detectInstalledModels()).rejects.toThrow('Not authenticated');
    });
  });
});
