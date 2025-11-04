/**
 * Unit tests for BaseAdapter interface
 * Tests the core adapter contract and common functionality
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// Base adapter interface
interface BaseAdapter {
  name: string;
  platform: 'claude' | 'gpt' | 'ollama' | 'custom';
  authenticate(credentials: Record<string, string>): Promise<boolean>;
  deploy(capsule: any): Promise<DeploymentResult>;
  undeploy(deploymentId: string): Promise<boolean>;
  getStatus(deploymentId: string): Promise<DeploymentStatus>;
  validateCapsule(capsule: any): Promise<ValidationResult>;
}

interface DeploymentResult {
  success: boolean;
  deploymentId?: string;
  externalId?: string;
  error?: string;
  metadata?: Record<string, any>;
}

interface DeploymentStatus {
  status: 'deployed' | 'deploying' | 'failed' | 'removed';
  deployedAt?: Date;
  lastChecked: Date;
  metadata?: Record<string, any>;
}

interface ValidationResult {
  valid: boolean;
  errors?: string[];
  warnings?: string[];
}

// Mock adapter implementation for testing
class MockAdapter implements BaseAdapter {
  name = 'mock-adapter';
  platform = 'custom' as const;
  private authenticated = false;
  private deployments = new Map<string, any>();

  async authenticate(credentials: Record<string, string>): Promise<boolean> {
    if (credentials.apiKey === 'valid-key') {
      this.authenticated = true;
      return true;
    }
    return false;
  }

  async deploy(capsule: any): Promise<DeploymentResult> {
    if (!this.authenticated) {
      return {
        success: false,
        error: 'Not authenticated',
      };
    }

    const deploymentId = `deploy_${Date.now()}`;
    this.deployments.set(deploymentId, {
      capsule,
      deployedAt: new Date(),
      status: 'deployed',
    });

    return {
      success: true,
      deploymentId,
      externalId: `ext_${deploymentId}`,
      metadata: { deployedAt: new Date() },
    };
  }

  async undeploy(deploymentId: string): Promise<boolean> {
    if (!this.deployments.has(deploymentId)) {
      return false;
    }
    this.deployments.delete(deploymentId);
    return true;
  }

  async getStatus(deploymentId: string): Promise<DeploymentStatus> {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      return {
        status: 'removed',
        lastChecked: new Date(),
      };
    }

    return {
      status: deployment.status,
      deployedAt: deployment.deployedAt,
      lastChecked: new Date(),
      metadata: deployment,
    };
  }

  async validateCapsule(capsule: any): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!capsule.metadata) {
      errors.push('Missing metadata');
    }
    if (!capsule.content) {
      errors.push('Missing content');
    }
    if (!capsule.metadata?.name) {
      errors.push('Missing name in metadata');
    }
    if (capsule.content && capsule.content.length > 100000) {
      warnings.push('Content exceeds recommended size');
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }
}

describe('BaseAdapter Interface', () => {
  let adapter: MockAdapter;

  beforeEach(() => {
    adapter = new MockAdapter();
    vi.clearAllMocks();
  });

  describe('Interface Contract', () => {
    it('should have required properties', () => {
      expect(adapter).toHaveProperty('name');
      expect(adapter).toHaveProperty('platform');
      expect(adapter.name).toBe('mock-adapter');
      expect(adapter.platform).toBe('custom');
    });

    it('should have required methods', () => {
      expect(typeof adapter.authenticate).toBe('function');
      expect(typeof adapter.deploy).toBe('function');
      expect(typeof adapter.undeploy).toBe('function');
      expect(typeof adapter.getStatus).toBe('function');
      expect(typeof adapter.validateCapsule).toBe('function');
    });

    it('should return correct platform type', () => {
      expect(['claude', 'gpt', 'ollama', 'custom']).toContain(adapter.platform);
    });
  });

  describe('Authentication', () => {
    it('should authenticate with valid credentials', async () => {
      const result = await adapter.authenticate({ apiKey: 'valid-key' });
      expect(result).toBe(true);
    });

    it('should reject invalid credentials', async () => {
      const result = await adapter.authenticate({ apiKey: 'invalid-key' });
      expect(result).toBe(false);
    });

    it('should handle missing credentials', async () => {
      const result = await adapter.authenticate({});
      expect(result).toBe(false);
    });

    it('should require authentication for deployment', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test content',
      };

      const result = await adapter.deploy(capsule);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });
  });

  describe('Deployment', () => {
    beforeEach(async () => {
      await adapter.authenticate({ apiKey: 'valid-key' });
    });

    it('should deploy valid capsule', async () => {
      const capsule = {
        metadata: { name: 'test-capsule', version: '1.0.0' },
        content: 'Test content for deployment',
      };

      const result = await adapter.deploy(capsule);

      expect(result.success).toBe(true);
      expect(result.deploymentId).toBeDefined();
      expect(result.externalId).toBeDefined();
      expect(result.deploymentId).toMatch(/^deploy_/);
      expect(result.externalId).toMatch(/^ext_deploy_/);
    });

    it('should return deployment metadata', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      };

      const result = await adapter.deploy(capsule);

      expect(result.metadata).toBeDefined();
      expect(result.metadata?.deployedAt).toBeInstanceOf(Date);
    });

    it('should generate unique deployment IDs', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      };

      const result1 = await adapter.deploy(capsule);
      const result2 = await adapter.deploy(capsule);

      expect(result1.deploymentId).not.toBe(result2.deploymentId);
    });

    it('should track deployments', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      };

      const deployResult = await adapter.deploy(capsule);
      const status = await adapter.getStatus(deployResult.deploymentId!);

      expect(status.status).toBe('deployed');
      expect(status.deployedAt).toBeInstanceOf(Date);
    });
  });

  describe('Undeployment', () => {
    beforeEach(async () => {
      await adapter.authenticate({ apiKey: 'valid-key' });
    });

    it('should undeploy existing deployment', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      };

      const deployResult = await adapter.deploy(capsule);
      const undeployResult = await adapter.undeploy(deployResult.deploymentId!);

      expect(undeployResult).toBe(true);
    });

    it('should fail to undeploy non-existent deployment', async () => {
      const result = await adapter.undeploy('non-existent-id');
      expect(result).toBe(false);
    });

    it('should remove deployment from tracking', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      };

      const deployResult = await adapter.deploy(capsule);
      await adapter.undeploy(deployResult.deploymentId!);

      const status = await adapter.getStatus(deployResult.deploymentId!);
      expect(status.status).toBe('removed');
    });
  });

  describe('Status Checking', () => {
    beforeEach(async () => {
      await adapter.authenticate({ apiKey: 'valid-key' });
    });

    it('should return deployment status', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      };

      const deployResult = await adapter.deploy(capsule);
      const status = await adapter.getStatus(deployResult.deploymentId!);

      expect(status).toHaveProperty('status');
      expect(status).toHaveProperty('lastChecked');
      expect(status.status).toBe('deployed');
      expect(status.lastChecked).toBeInstanceOf(Date);
    });

    it('should return removed status for non-existent deployment', async () => {
      const status = await adapter.getStatus('non-existent-id');

      expect(status.status).toBe('removed');
      expect(status.deployedAt).toBeUndefined();
    });

    it('should include metadata in status', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      };

      const deployResult = await adapter.deploy(capsule);
      const status = await adapter.getStatus(deployResult.deploymentId!);

      expect(status.metadata).toBeDefined();
    });
  });

  describe('Validation', () => {
    it('should validate correct capsule', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: 'Test content',
      };

      const result = await adapter.validateCapsule(capsule);

      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    it('should detect missing metadata', async () => {
      const capsule = {
        content: 'Test content',
      };

      const result = await adapter.validateCapsule(capsule);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Missing metadata');
    });

    it('should detect missing content', async () => {
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
      };

      const result = await adapter.validateCapsule(capsule);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Missing content');
    });

    it('should detect missing name', async () => {
      const capsule = {
        metadata: { version: '1.0.0' },
        content: 'test',
      };

      const result = await adapter.validateCapsule(capsule);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Missing name in metadata');
    });

    it('should provide warnings for large content', async () => {
      const largeContent = 'a'.repeat(100001);
      const capsule = {
        metadata: { name: 'test', version: '1.0.0' },
        content: largeContent,
      };

      const result = await adapter.validateCapsule(capsule);

      expect(result.warnings).toBeDefined();
      expect(result.warnings).toContain('Content exceeds recommended size');
    });

    it('should collect multiple errors', async () => {
      const capsule = {};

      const result = await adapter.validateCapsule(capsule);

      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(1);
    });
  });

  describe('Error Handling', () => {
    it('should handle null capsule gracefully', async () => {
      await expect(adapter.validateCapsule(null)).resolves.toBeDefined();
    });

    it('should handle undefined capsule gracefully', async () => {
      await expect(adapter.validateCapsule(undefined)).resolves.toBeDefined();
    });

    it('should handle empty object capsule', async () => {
      const result = await adapter.validateCapsule({});
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
    });
  });

  describe('Type Safety', () => {
    it('should enforce platform types', () => {
      const validPlatforms: Array<'claude' | 'gpt' | 'ollama' | 'custom'> = [
        'claude',
        'gpt',
        'ollama',
        'custom',
      ];

      expect(validPlatforms).toContain(adapter.platform);
    });

    it('should enforce deployment result structure', async () => {
      await adapter.authenticate({ apiKey: 'valid-key' });
      const result = await adapter.deploy({
        metadata: { name: 'test', version: '1.0.0' },
        content: 'test',
      });

      expect(result).toHaveProperty('success');
      expect(typeof result.success).toBe('boolean');
    });

    it('should enforce status result structure', async () => {
      const status = await adapter.getStatus('any-id');

      expect(status).toHaveProperty('status');
      expect(status).toHaveProperty('lastChecked');
      expect(['deployed', 'deploying', 'failed', 'removed']).toContain(status.status);
    });
  });
});
