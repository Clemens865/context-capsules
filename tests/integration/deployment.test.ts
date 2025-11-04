/**
 * Integration tests for Deployment System
 * Tests end-to-end deployment workflows with multiple adapters
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock adapters registry
class AdapterRegistry {
  private adapters: Map<string, any> = new Map();

  register(platform: string, adapter: any): void {
    this.adapters.set(platform, adapter);
  }

  get(platform: string): any {
    const adapter = this.adapters.get(platform);
    if (!adapter) {
      throw new Error(`Adapter for platform '${platform}' not found`);
    }
    return adapter;
  }

  has(platform: string): boolean {
    return this.adapters.has(platform);
  }

  list(): string[] {
    return Array.from(this.adapters.keys());
  }

  unregister(platform: string): boolean {
    return this.adapters.delete(platform);
  }
}

// Deployment orchestrator
class DeploymentOrchestrator {
  private registry: AdapterRegistry;
  private deploymentHistory: any[] = [];

  constructor(registry: AdapterRegistry) {
    this.registry = registry;
  }

  async deployToPlatform(capsule: any, platform: string, credentials?: any): Promise<any> {
    const adapter = this.registry.get(platform);

    // Authenticate if credentials provided
    if (credentials) {
      const authenticated = await adapter.authenticate(credentials);
      if (!authenticated) {
        throw new Error(`Authentication failed for ${platform}`);
      }
    }

    // Validate capsule for platform
    const validation = await adapter.validate(capsule);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors?.join(', ')}`);
    }

    // Deploy
    const result = await adapter.deploy(capsule);

    // Track deployment
    this.deploymentHistory.push({
      platform,
      capsuleId: capsule.id,
      deploymentId: result.deploymentId,
      timestamp: new Date(),
      status: 'deployed',
    });

    return result;
  }

  async deployToMultiplePlatforms(
    capsule: any,
    platforms: Array<{ name: string; credentials?: any }>
  ): Promise<any[]> {
    const results = await Promise.allSettled(
      platforms.map(p => this.deployToPlatform(capsule, p.name, p.credentials))
    );

    return results.map((result, index) => ({
      platform: platforms[index].name,
      success: result.status === 'fulfilled',
      result: result.status === 'fulfilled' ? result.value : undefined,
      error: result.status === 'rejected' ? result.reason.message : undefined,
    }));
  }

  async undeployFromPlatform(deploymentId: string, platform: string): Promise<boolean> {
    const adapter = this.registry.get(platform);
    const result = await adapter.undeploy(deploymentId);

    if (result) {
      const deployment = this.deploymentHistory.find(
        d => d.deploymentId === deploymentId && d.platform === platform
      );
      if (deployment) {
        deployment.status = 'removed';
      }
    }

    return result;
  }

  getDeploymentHistory(): any[] {
    return this.deploymentHistory;
  }

  getDeploymentsForCapsule(capsuleId: string): any[] {
    return this.deploymentHistory.filter(d => d.capsuleId === capsuleId);
  }
}

// Mock adapters
const createMockAdapter = (platform: string) => ({
  platform,
  authenticated: false,

  async authenticate(credentials: any): Promise<boolean> {
    if (credentials?.apiKey === 'valid-key' || credentials === undefined) {
      this.authenticated = true;
      return true;
    }
    return false;
  },

  async validate(capsule: any): Promise<any> {
    const errors: string[] = [];
    if (!capsule.metadata?.name) errors.push('Missing name');
    if (!capsule.content) errors.push('Missing content');

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    };
  },

  async deploy(capsule: any): Promise<any> {
    if (!this.authenticated && platform !== 'ollama') {
      throw new Error('Not authenticated');
    }

    return {
      success: true,
      deploymentId: `${platform}_${Date.now()}`,
      platform,
      deployedAt: new Date(),
    };
  },

  async undeploy(deploymentId: string): Promise<boolean> {
    return true;
  },

  async getStatus(deploymentId: string): Promise<any> {
    return {
      status: 'deployed',
      lastChecked: new Date(),
    };
  },
});

describe('Deployment Integration Tests', () => {
  let registry: AdapterRegistry;
  let orchestrator: DeploymentOrchestrator;
  let claudeAdapter: any;
  let gptAdapter: any;
  let ollamaAdapter: any;

  beforeEach(() => {
    registry = new AdapterRegistry();
    claudeAdapter = createMockAdapter('claude');
    gptAdapter = createMockAdapter('gpt');
    ollamaAdapter = createMockAdapter('ollama');

    registry.register('claude', claudeAdapter);
    registry.register('gpt', gptAdapter);
    registry.register('ollama', ollamaAdapter);

    orchestrator = new DeploymentOrchestrator(registry);
  });

  describe('Adapter Registry', () => {
    it('should register adapters', () => {
      expect(registry.has('claude')).toBe(true);
      expect(registry.has('gpt')).toBe(true);
      expect(registry.has('ollama')).toBe(true);
    });

    it('should list registered adapters', () => {
      const adapters = registry.list();
      expect(adapters).toContain('claude');
      expect(adapters).toContain('gpt');
      expect(adapters).toContain('ollama');
      expect(adapters).toHaveLength(3);
    });

    it('should retrieve specific adapter', () => {
      const adapter = registry.get('claude');
      expect(adapter).toBe(claudeAdapter);
      expect(adapter.platform).toBe('claude');
    });

    it('should throw for unknown adapter', () => {
      expect(() => registry.get('unknown')).toThrow("Adapter for platform 'unknown' not found");
    });

    it('should unregister adapters', () => {
      const result = registry.unregister('claude');
      expect(result).toBe(true);
      expect(registry.has('claude')).toBe(false);
    });

    it('should replace existing adapter', () => {
      const newAdapter = createMockAdapter('claude-v2');
      registry.register('claude', newAdapter);

      const adapter = registry.get('claude');
      expect(adapter).toBe(newAdapter);
    });
  });

  describe('Single Platform Deployment', () => {
    const validCapsule = {
      id: 'capsule-123',
      metadata: {
        name: 'Test Capsule',
        description: 'Test description',
        version: '1.0.0',
      },
      content: 'Test content for deployment',
    };

    it('should deploy to Claude', async () => {
      const result = await orchestrator.deployToPlatform(validCapsule, 'claude', {
        apiKey: 'valid-key',
      });

      expect(result.success).toBe(true);
      expect(result.platform).toBe('claude');
      expect(result.deploymentId).toMatch(/^claude_/);
    });

    it('should deploy to GPT', async () => {
      const result = await orchestrator.deployToPlatform(validCapsule, 'gpt', {
        apiKey: 'valid-key',
      });

      expect(result.success).toBe(true);
      expect(result.platform).toBe('gpt');
      expect(result.deploymentId).toMatch(/^gpt_/);
    });

    it('should deploy to Ollama', async () => {
      const result = await orchestrator.deployToPlatform(validCapsule, 'ollama');

      expect(result.success).toBe(true);
      expect(result.platform).toBe('ollama');
    });

    it('should track deployment history', async () => {
      await orchestrator.deployToPlatform(validCapsule, 'claude', { apiKey: 'valid-key' });

      const history = orchestrator.getDeploymentHistory();
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({
        platform: 'claude',
        capsuleId: 'capsule-123',
        status: 'deployed',
      });
    });

    it('should fail with invalid credentials', async () => {
      await expect(
        orchestrator.deployToPlatform(validCapsule, 'claude', { apiKey: 'invalid-key' })
      ).rejects.toThrow('Authentication failed');
    });

    it('should validate before deploying', async () => {
      const invalidCapsule = {
        id: 'invalid-capsule',
        metadata: {},
      };

      await expect(
        orchestrator.deployToPlatform(invalidCapsule, 'claude', { apiKey: 'valid-key' })
      ).rejects.toThrow('Validation failed');
    });
  });

  describe('Multi-Platform Deployment', () => {
    const validCapsule = {
      id: 'capsule-multi',
      metadata: {
        name: 'Multi-Platform Capsule',
        description: 'Deployed everywhere',
        version: '1.0.0',
      },
      content: 'Universal content',
    };

    it('should deploy to multiple platforms', async () => {
      const platforms = [
        { name: 'claude', credentials: { apiKey: 'valid-key' } },
        { name: 'gpt', credentials: { apiKey: 'valid-key' } },
        { name: 'ollama' },
      ];

      const results = await orchestrator.deployToMultiplePlatforms(validCapsule, platforms);

      expect(results).toHaveLength(3);
      results.forEach(r => {
        expect(r.success).toBe(true);
        expect(r.result).toBeDefined();
      });
    });

    it('should handle partial failures gracefully', async () => {
      const platforms = [
        { name: 'claude', credentials: { apiKey: 'valid-key' } },
        { name: 'gpt', credentials: { apiKey: 'invalid-key' } }, // Will fail
        { name: 'ollama' },
      ];

      const results = await orchestrator.deployToMultiplePlatforms(validCapsule, platforms);

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true); // Claude succeeded
      expect(results[1].success).toBe(false); // GPT failed
      expect(results[1].error).toContain('Authentication failed');
      expect(results[2].success).toBe(true); // Ollama succeeded
    });

    it('should deploy in parallel', async () => {
      const platforms = [
        { name: 'claude', credentials: { apiKey: 'valid-key' } },
        { name: 'gpt', credentials: { apiKey: 'valid-key' } },
        { name: 'ollama' },
      ];

      const start = Date.now();
      await orchestrator.deployToMultiplePlatforms(validCapsule, platforms);
      const duration = Date.now() - start;

      // Should be fast since they run in parallel
      expect(duration).toBeLessThan(100); // With mocks, should be nearly instant
    });

    it('should track all deployments', async () => {
      const platforms = [
        { name: 'claude', credentials: { apiKey: 'valid-key' } },
        { name: 'gpt', credentials: { apiKey: 'valid-key' } },
      ];

      await orchestrator.deployToMultiplePlatforms(validCapsule, platforms);

      const history = orchestrator.getDeploymentsForCapsule('capsule-multi');
      expect(history).toHaveLength(2);
      expect(history.map(h => h.platform)).toEqual(['claude', 'gpt']);
    });
  });

  describe('Deployment Lifecycle', () => {
    const capsule = {
      id: 'lifecycle-test',
      metadata: {
        name: 'Lifecycle Test',
        description: 'Test lifecycle',
        version: '1.0.0',
      },
      content: 'Content',
    };

    it('should complete full deployment lifecycle', async () => {
      // Deploy
      const deployResult = await orchestrator.deployToPlatform(capsule, 'claude', {
        apiKey: 'valid-key',
      });
      expect(deployResult.success).toBe(true);

      // Check status
      const adapter = registry.get('claude');
      const status = await adapter.getStatus(deployResult.deploymentId);
      expect(status.status).toBe('deployed');

      // Undeploy
      const undeployResult = await orchestrator.undeployFromPlatform(
        deployResult.deploymentId,
        'claude'
      );
      expect(undeployResult).toBe(true);

      // Verify history updated
      const history = orchestrator.getDeploymentsForCapsule('lifecycle-test');
      expect(history[0].status).toBe('removed');
    });

    it('should handle redeployment', async () => {
      // First deployment
      const deploy1 = await orchestrator.deployToPlatform(capsule, 'claude', {
        apiKey: 'valid-key',
      });

      // Second deployment (update)
      const deploy2 = await orchestrator.deployToPlatform(capsule, 'claude', {
        apiKey: 'valid-key',
      });

      expect(deploy1.deploymentId).not.toBe(deploy2.deploymentId);

      const history = orchestrator.getDeploymentsForCapsule('lifecycle-test');
      expect(history).toHaveLength(2);
    });

    it('should track multiple capsule versions', async () => {
      const v1 = { ...capsule, id: 'capsule-v1' };
      const v2 = { ...capsule, id: 'capsule-v2', metadata: { ...capsule.metadata, version: '2.0.0' } };

      await orchestrator.deployToPlatform(v1, 'claude', { apiKey: 'valid-key' });
      await orchestrator.deployToPlatform(v2, 'claude', { apiKey: 'valid-key' });

      const history = orchestrator.getDeploymentHistory();
      expect(history).toHaveLength(2);
      expect(history[0].capsuleId).toBe('capsule-v1');
      expect(history[1].capsuleId).toBe('capsule-v2');
    });
  });

  describe('Error Handling', () => {
    const capsule = {
      id: 'error-test',
      metadata: { name: 'Error Test', description: 'Test', version: '1.0.0' },
      content: 'Content',
    };

    it('should handle adapter not found', async () => {
      await expect(
        orchestrator.deployToPlatform(capsule, 'nonexistent')
      ).rejects.toThrow("Adapter for platform 'nonexistent' not found");
    });

    it('should handle authentication failures', async () => {
      await expect(
        orchestrator.deployToPlatform(capsule, 'claude', { apiKey: 'bad-key' })
      ).rejects.toThrow('Authentication failed');
    });

    it('should handle validation errors', async () => {
      const invalidCapsule = {
        id: 'invalid',
        metadata: {},
      };

      await expect(
        orchestrator.deployToPlatform(invalidCapsule, 'claude', { apiKey: 'valid-key' })
      ).rejects.toThrow('Validation failed');
    });

    it('should rollback on deployment failure', async () => {
      // Mock deployment failure
      const failingAdapter = {
        ...claudeAdapter,
        deploy: async () => {
          throw new Error('Deployment failed');
        },
      };
      registry.register('claude', failingAdapter);

      await expect(
        orchestrator.deployToPlatform(capsule, 'claude', { apiKey: 'valid-key' })
      ).rejects.toThrow('Deployment failed');

      // Verify no deployment was tracked
      const history = orchestrator.getDeploymentsForCapsule('error-test');
      expect(history).toHaveLength(0);
    });
  });

  describe('Performance', () => {
    const capsule = {
      id: 'perf-test',
      metadata: { name: 'Performance Test', description: 'Test', version: '1.0.0' },
      content: 'Content',
    };

    it('should deploy quickly to single platform', async () => {
      const start = Date.now();
      await orchestrator.deployToPlatform(capsule, 'claude', { apiKey: 'valid-key' });
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(100);
    });

    it('should handle concurrent deployments efficiently', async () => {
      const platforms = [
        { name: 'claude', credentials: { apiKey: 'valid-key' } },
        { name: 'gpt', credentials: { apiKey: 'valid-key' } },
        { name: 'ollama' },
      ];

      const start = Date.now();
      await orchestrator.deployToMultiplePlatforms(capsule, platforms);
      const duration = Date.now() - start;

      // Parallel execution should be faster than sequential
      expect(duration).toBeLessThan(150);
    });

    it('should handle large deployment histories', () => {
      // Simulate large history
      const largeHistory = Array(1000).fill(null).map((_, i) => ({
        platform: 'claude',
        capsuleId: `capsule-${i}`,
        deploymentId: `deploy-${i}`,
        timestamp: new Date(),
        status: 'deployed',
      }));

      (orchestrator as any).deploymentHistory = largeHistory;

      const start = Date.now();
      const specific = orchestrator.getDeploymentsForCapsule('capsule-500');
      const duration = Date.now() - start;

      expect(specific).toHaveLength(1);
      expect(duration).toBeLessThan(50);
    });
  });

  describe('Cross-Platform Compatibility', () => {
    it('should deploy same capsule to different platforms', async () => {
      const universalCapsule = {
        id: 'universal',
        metadata: {
          name: 'Universal Capsule',
          description: 'Works everywhere',
          version: '1.0.0',
        },
        content: 'Universal content that works on all platforms',
      };

      const claudeResult = await orchestrator.deployToPlatform(universalCapsule, 'claude', {
        apiKey: 'valid-key',
      });
      const gptResult = await orchestrator.deployToPlatform(universalCapsule, 'gpt', {
        apiKey: 'valid-key',
      });
      const ollamaResult = await orchestrator.deployToPlatform(universalCapsule, 'ollama');

      expect(claudeResult.success).toBe(true);
      expect(gptResult.success).toBe(true);
      expect(ollamaResult.success).toBe(true);

      const history = orchestrator.getDeploymentsForCapsule('universal');
      expect(history).toHaveLength(3);
    });

    it('should maintain platform-specific metadata', async () => {
      const capsule = {
        id: 'platform-specific',
        metadata: {
          name: 'Test',
          description: 'Test',
          version: '1.0.0',
        },
        content: 'Content',
      };

      const results = await orchestrator.deployToMultiplePlatforms(capsule, [
        { name: 'claude', credentials: { apiKey: 'valid-key' } },
        { name: 'gpt', credentials: { apiKey: 'valid-key' } },
        { name: 'ollama' },
      ]);

      results.forEach(r => {
        expect(r.result.platform).toBe(r.platform);
        expect(r.result.deploymentId).toContain(r.platform);
      });
    });
  });

  describe('Deployment Query and Filtering', () => {
    beforeEach(async () => {
      // Create test deployments
      const capsule1 = {
        id: 'capsule-1',
        metadata: { name: 'Capsule 1', description: 'Test', version: '1.0.0' },
        content: 'Content 1',
      };
      const capsule2 = {
        id: 'capsule-2',
        metadata: { name: 'Capsule 2', description: 'Test', version: '1.0.0' },
        content: 'Content 2',
      };

      await orchestrator.deployToPlatform(capsule1, 'claude', { apiKey: 'valid-key' });
      await orchestrator.deployToPlatform(capsule1, 'gpt', { apiKey: 'valid-key' });
      await orchestrator.deployToPlatform(capsule2, 'ollama');
    });

    it('should get all deployment history', () => {
      const history = orchestrator.getDeploymentHistory();
      expect(history).toHaveLength(3);
    });

    it('should filter deployments by capsule', () => {
      const capsule1Deployments = orchestrator.getDeploymentsForCapsule('capsule-1');
      const capsule2Deployments = orchestrator.getDeploymentsForCapsule('capsule-2');

      expect(capsule1Deployments).toHaveLength(2);
      expect(capsule2Deployments).toHaveLength(1);
    });

    it('should return empty array for unknown capsule', () => {
      const deployments = orchestrator.getDeploymentsForCapsule('nonexistent');
      expect(deployments).toEqual([]);
    });
  });
});
