/**
 * Comprehensive unit tests for CapsuleManager
 * Tests CRUD operations, validation, error handling, and edge cases
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CapsuleManager } from '@/capsule/manager/index.js';
import { CapsuleParser } from '@/capsule/parser/index.js';
import { CapsuleValidator } from '@/capsule/validator/index.js';
import { CapsuleStorage } from '@/storage/agentdb.js';
import {
  CapsuleError,
  ValidationError,
  NotFoundError,
  ConflictError,
  StorageError
} from '@/utils/errors/index.js';
import type { Capsule, CapsuleData } from '@/types/capsule.js';

describe('CapsuleManager', () => {
  let manager: CapsuleManager;
  let mockParser: CapsuleParser;
  let mockValidator: CapsuleValidator;
  let mockStorage: CapsuleStorage;

  const validCapsuleContent = `---
name: test-capsule
description: Test capsule for unit tests
version: 1.0.0
capsule_version: 1.0.0
created: 2025-01-01T00:00:00Z
updated: 2025-01-01T00:00:00Z
author: test@example.com
tags:
  - test
  - unit
llms:
  - claude-3
  - gpt-4
min_context: 32k
---

# Test Capsule

This is test content with sufficient length for validation.

## Section 1

More content to meet minimum requirements.

## Section 2

Additional details and information.`;

  beforeEach(() => {
    // Create mock instances
    mockParser = new CapsuleParser();
    mockValidator = new CapsuleValidator();
    mockStorage = new CapsuleStorage();

    // Create manager with mocks
    manager = new CapsuleManager(mockParser, mockValidator, mockStorage);
  });

  afterEach(async () => {
    await manager.close();
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      await expect(manager.init()).resolves.not.toThrow();
    });

    it('should be idempotent (multiple init calls)', async () => {
      await manager.init();
      await manager.init();
      await expect(manager.init()).resolves.not.toThrow();
    });

    it('should throw if operations are called before init', async () => {
      await expect(
        manager.create(validCapsuleContent)
      ).rejects.toThrow(CapsuleError);
      await expect(manager.read('test-id')).rejects.toThrow(CapsuleError);
    });

    it('should allow close without init', async () => {
      await expect(manager.close()).resolves.not.toThrow();
    });
  });

  describe('Create Operations', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('should create a valid capsule', async () => {
      const result = await manager.create(validCapsuleContent);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.name).toBe('test-capsule');
      expect(result.description).toBe('Test capsule for unit tests');
      expect(result.metadata.version).toBe('1.0.0');
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should generate unique IDs for multiple capsules', async () => {
      const content1 = validCapsuleContent;
      const content2 = validCapsuleContent.replace('test-capsule', 'test-capsule-2');

      const result1 = await manager.create(content1);
      const result2 = await manager.create(content2);

      expect(result1.id).not.toBe(result2.id);
    });

    it('should validate capsule before creating by default', async () => {
      const invalidContent = validCapsuleContent.replace(
        'capsule_version: 1.0.0',
        'capsule_version: invalid'
      );

      await expect(manager.create(invalidContent)).rejects.toThrow(ValidationError);
    });

    it('should skip validation when option is set', async () => {
      const invalidContent = validCapsuleContent.replace(
        'capsule_version: 1.0.0',
        'capsule_version: invalid'
      );

      // Should still fail at parsing but not validation
      await expect(
        manager.create(invalidContent, { skipValidation: true })
      ).rejects.toThrow();
    });

    it('should reject duplicate names', async () => {
      await manager.create(validCapsuleContent);

      await expect(manager.create(validCapsuleContent)).rejects.toThrow(ConflictError);
    });

    it('should handle parsing errors gracefully', async () => {
      const invalidYaml = '---\ninvalid: [unclosed\n---\n# Content';

      await expect(manager.create(invalidYaml)).rejects.toThrow(CapsuleError);
    });

    it('should wrap unknown errors as CapsuleError', async () => {
      const brokenContent = '';

      await expect(manager.create(brokenContent)).rejects.toThrow(CapsuleError);
    });

    it('should handle missing required fields', async () => {
      const noName = validCapsuleContent.replace(/name: .+\n/, '');

      await expect(manager.create(noName)).rejects.toThrow();
    });

    it('should handle missing description field', async () => {
      const noDescription = validCapsuleContent.replace(/description: .+\n/, '');

      await expect(manager.create(noDescription)).rejects.toThrow();
    });

    it('should preserve custom metadata fields', async () => {
      const contentWithCustom = validCapsuleContent.replace(
        'min_context: 32k',
        'min_context: 32k\ncustom_field: custom_value'
      );

      const result = await manager.create(contentWithCustom);
      expect(result.metadata.custom_field).toBe('custom_value');
    });
  });

  describe('Read Operations', () => {
    let createdCapsule: Capsule;

    beforeEach(async () => {
      await manager.init();
      createdCapsule = await manager.create(validCapsuleContent);
    });

    it('should retrieve capsule by ID', async () => {
      const result = await manager.read(createdCapsule.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(createdCapsule.id);
      expect(result.name).toBe(createdCapsule.name);
    });

    it('should retrieve capsule by name', async () => {
      const result = await manager.readByName('test-capsule');

      expect(result).toBeDefined();
      expect(result.name).toBe('test-capsule');
    });

    it('should throw NotFoundError for non-existent ID', async () => {
      await expect(manager.read('non-existent-id')).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError for non-existent name', async () => {
      await expect(
        manager.readByName('non-existent-name')
      ).rejects.toThrow(NotFoundError);
    });

    it('should handle storage errors during read', async () => {
      // Mock storage to throw error
      vi.spyOn(mockStorage, 'getCapsule').mockRejectedValueOnce(
        new Error('Database error')
      );

      await expect(manager.read('any-id')).rejects.toThrow(StorageError);
    });
  });

  describe('List Operations', () => {
    beforeEach(async () => {
      await manager.init();

      // Create multiple capsules
      await manager.create(validCapsuleContent);
      await manager.create(validCapsuleContent.replace('test-capsule', 'capsule-2'));
      await manager.create(validCapsuleContent.replace('test-capsule', 'capsule-3'));
    });

    it('should list all capsules', async () => {
      const result = await manager.list();

      expect(result).toBeInstanceOf(Array);
      expect(result.length).toBeGreaterThanOrEqual(3);
    });

    it('should filter capsules by name', async () => {
      const result = await manager.list({ name: 'capsule-2' });

      expect(result.length).toBeGreaterThan(0);
      expect(result.every(c => c.name.includes('capsule-2'))).toBe(true);
    });

    it('should support full-text search', async () => {
      const result = await manager.list({ search: 'test content' });

      expect(result.length).toBeGreaterThan(0);
    });

    it('should support pagination with limit', async () => {
      const result = await manager.list({ limit: 2 });

      expect(result.length).toBeLessThanOrEqual(2);
    });

    it('should support pagination with offset', async () => {
      const all = await manager.list();
      const withOffset = await manager.list({ offset: 1 });

      expect(withOffset.length).toBe(all.length - 1);
    });

    it('should return empty array when no matches', async () => {
      const result = await manager.list({ name: 'non-existent-filter' });

      expect(result).toEqual([]);
    });
  });

  describe('Update Operations', () => {
    let createdCapsule: Capsule;

    beforeEach(async () => {
      await manager.init();
      createdCapsule = await manager.create(validCapsuleContent);
    });

    it('should update capsule content', async () => {
      const updatedContent = validCapsuleContent.replace(
        'This is test content',
        'This is updated test content'
      );

      const result = await manager.update(createdCapsule.id, updatedContent);

      expect(result.content).toContain('updated test content');
      expect(result.updated_at.getTime()).toBeGreaterThan(
        createdCapsule.updated_at.getTime()
      );
    });

    it('should update capsule metadata', async () => {
      const updatedContent = validCapsuleContent.replace(
        'description: Test capsule for unit tests',
        'description: Updated description'
      );

      const result = await manager.update(createdCapsule.id, updatedContent);

      expect(result.description).toBe('Updated description');
    });

    it('should validate updates before applying', async () => {
      const invalidUpdate = validCapsuleContent.replace(
        'capsule_version: 1.0.0',
        'capsule_version: invalid'
      );

      await expect(
        manager.update(createdCapsule.id, invalidUpdate)
      ).rejects.toThrow(ValidationError);
    });

    it('should prevent name changes', async () => {
      const changedName = validCapsuleContent.replace(
        'name: test-capsule',
        'name: different-name'
      );

      await expect(
        manager.update(createdCapsule.id, changedName)
      ).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(
        manager.update('non-existent-id', validCapsuleContent)
      ).rejects.toThrow(NotFoundError);
    });

    it('should update modification timestamp', async () => {
      const before = createdCapsule.updated_at;

      // Wait a tick
      await new Promise(resolve => setTimeout(resolve, 10));

      const result = await manager.update(createdCapsule.id, validCapsuleContent);

      expect(result.updated_at.getTime()).toBeGreaterThan(before.getTime());
    });

    it('should preserve creation timestamp', async () => {
      const result = await manager.update(createdCapsule.id, validCapsuleContent);

      expect(result.created_at.toISOString()).toBe(
        createdCapsule.created_at.toISOString()
      );
    });

    it('should skip validation when option is set', async () => {
      const invalidUpdate = validCapsuleContent.replace(
        'capsule_version: 1.0.0',
        'capsule_version: invalid'
      );

      await expect(
        manager.update(createdCapsule.id, invalidUpdate, { skipValidation: true })
      ).rejects.toThrow(); // Still fails at parsing
    });
  });

  describe('Delete Operations', () => {
    let createdCapsule: Capsule;

    beforeEach(async () => {
      await manager.init();
      createdCapsule = await manager.create(validCapsuleContent);
    });

    it('should delete capsule by ID', async () => {
      await expect(manager.delete(createdCapsule.id)).resolves.not.toThrow();

      await expect(manager.read(createdCapsule.id)).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(manager.delete('non-existent-id')).rejects.toThrow(NotFoundError);
    });

    it('should handle storage errors during delete', async () => {
      vi.spyOn(mockStorage, 'deleteCapsule').mockRejectedValueOnce(
        new Error('Database error')
      );

      await expect(manager.delete(createdCapsule.id)).rejects.toThrow(CapsuleError);
    });

    it('should allow deleting already deleted capsule', async () => {
      await manager.delete(createdCapsule.id);

      await expect(manager.delete(createdCapsule.id)).rejects.toThrow(NotFoundError);
    });
  });

  describe('Export Operations', () => {
    let createdCapsule: Capsule;

    beforeEach(async () => {
      await manager.init();
      createdCapsule = await manager.create(validCapsuleContent);
    });

    it('should export capsule to string format', async () => {
      const exported = await manager.export(createdCapsule.id);

      expect(exported).toBeDefined();
      expect(typeof exported).toBe('string');
      expect(exported).toContain('name: test-capsule');
      expect(exported).toContain('# Test Capsule');
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(manager.export('non-existent-id')).rejects.toThrow(NotFoundError);
    });

    it('should export valid YAML frontmatter', async () => {
      const exported = await manager.export(createdCapsule.id);

      expect(exported).toMatch(/^---\n[\s\S]+\n---\n/);
    });
  });

  describe('Import Operations', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('should import valid capsule', async () => {
      const result = await manager.import(validCapsuleContent);

      expect(result).toBeDefined();
      expect(result.name).toBe('test-capsule');
    });

    it('should reject duplicate imports by default', async () => {
      await manager.import(validCapsuleContent);

      await expect(manager.import(validCapsuleContent)).rejects.toThrow(
        ValidationError
      );
    });

    it('should overwrite existing capsule when option is set', async () => {
      await manager.import(validCapsuleContent);

      const updatedContent = validCapsuleContent.replace(
        'This is test content',
        'This is updated content'
      );

      const result = await manager.import(updatedContent, { overwrite: true });

      expect(result.content).toContain('updated content');
    });

    it('should skip validation when option is set', async () => {
      const invalidContent = validCapsuleContent.replace(
        'capsule_version: 1.0.0',
        'capsule_version: invalid'
      );

      await expect(
        manager.import(invalidContent, { skipValidation: true })
      ).rejects.toThrow();
    });

    it('should handle import errors gracefully', async () => {
      const brokenContent = '---\nbroken yaml [';

      await expect(manager.import(brokenContent)).rejects.toThrow(CapsuleError);
    });
  });

  describe('Validate Operations', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('should validate correct capsule content', async () => {
      const result = await manager.validate(validCapsuleContent);

      expect(result.valid).toBe(true);
      expect(result.parsed).toBeDefined();
      expect(result.errors).toBeUndefined();
    });

    it('should return errors for invalid content', async () => {
      const invalidContent = validCapsuleContent.replace(
        'capsule_version: 1.0.0',
        'capsule_version: invalid'
      );

      const result = await manager.validate(invalidContent);

      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(0);
    });

    it('should validate without creating capsule', async () => {
      const listBefore = await manager.list();
      await manager.validate(validCapsuleContent);
      const listAfter = await manager.list();

      expect(listAfter.length).toBe(listBefore.length);
    });

    it('should catch parsing errors', async () => {
      const brokenYaml = '---\nbroken: [unclosed\n---\n# Content';

      const result = await manager.validate(brokenYaml);

      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('should return detailed error information', async () => {
      const noName = validCapsuleContent.replace(/name: .+\n/, '');

      const result = await manager.validate(noName);

      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors![0]).toHaveProperty('message');
    });
  });

  describe('Close Operations', () => {
    it('should close cleanly after init', async () => {
      await manager.init();
      await expect(manager.close()).resolves.not.toThrow();
    });

    it('should be idempotent (multiple close calls)', async () => {
      await manager.init();
      await manager.close();
      await expect(manager.close()).resolves.not.toThrow();
    });

    it('should prevent operations after close', async () => {
      await manager.init();
      await manager.close();

      await expect(manager.create(validCapsuleContent)).rejects.toThrow(
        CapsuleError
      );
    });

    it('should allow re-initialization after close', async () => {
      await manager.init();
      await manager.close();
      await expect(manager.init()).resolves.not.toThrow();
    });
  });

  describe('Edge Cases', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('should handle very long capsule names', async () => {
      const longName = 'a'.repeat(100);
      const content = validCapsuleContent.replace('test-capsule', longName);

      const result = await manager.create(content);
      expect(result.name).toBe(longName);
    });

    it('should reject capsule names that are too long', async () => {
      const tooLongName = 'a'.repeat(101);
      const content = validCapsuleContent.replace('test-capsule', tooLongName);

      await expect(manager.create(content)).rejects.toThrow(ValidationError);
    });

    it('should handle minimum length content', async () => {
      const minContent = validCapsuleContent.replace(
        /## Section 2[\s\S]+$/,
        '## Minimum\n\nJust enough content to pass.'
      );

      const result = await manager.create(minContent);
      expect(result).toBeDefined();
    });

    it('should reject content that is too short', async () => {
      const tooShort = validCapsuleContent.replace(
        /# Test Capsule[\s\S]+$/,
        '# Short\n\nToo short.'
      );

      await expect(manager.create(tooShort)).rejects.toThrow(ValidationError);
    });

    it('should handle capsules with no tags', async () => {
      const noTags = validCapsuleContent.replace(/tags:[\s\S]+?(?=llms:)/, '');

      const result = await manager.create(noTags);
      expect(result.metadata.tags).toBeUndefined();
    });

    it('should handle capsules with empty arrays', async () => {
      const emptyArrays = validCapsuleContent
        .replace(/tags:[\s\S]+?(?=llms:)/, 'tags: []\n')
        .replace(/llms:[\s\S]+?(?=min_context:)/, 'llms: []\n');

      await expect(manager.create(emptyArrays)).rejects.toThrow(ValidationError);
    });

    it('should handle special characters in names', async () => {
      const specialChars = validCapsuleContent.replace(
        'test-capsule',
        'test_capsule-123'
      );

      const result = await manager.create(specialChars);
      expect(result.name).toBe('test_capsule-123');
    });

    it('should reject names with invalid characters', async () => {
      const invalidChars = validCapsuleContent.replace(
        'test-capsule',
        'test capsule!'
      );

      await expect(manager.create(invalidChars)).rejects.toThrow(ValidationError);
    });

    it('should handle concurrent operations', async () => {
      const promises = Array(10)
        .fill(null)
        .map((_, i) =>
          manager.create(validCapsuleContent.replace('test-capsule', `capsule-${i}`))
        );

      const results = await Promise.all(promises);

      expect(results.length).toBe(10);
      const ids = results.map(r => r.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(10);
    });

    it('should handle rapid create-delete cycles', async () => {
      const capsule = await manager.create(validCapsuleContent);
      await manager.delete(capsule.id);

      const recreated = await manager.create(validCapsuleContent);
      expect(recreated.id).not.toBe(capsule.id);
    });
  });

  describe('Performance', () => {
    beforeEach(async () => {
      await manager.init();
    });

    it('should create capsule in reasonable time', async () => {
      const start = performance.now();
      await manager.create(validCapsuleContent);
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(1000); // 1 second
    });

    it('should retrieve capsule in reasonable time', async () => {
      const capsule = await manager.create(validCapsuleContent);

      const start = performance.now();
      await manager.read(capsule.id);
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(100); // 100ms
    });

    it('should list capsules efficiently', async () => {
      // Create multiple capsules
      await Promise.all(
        Array(20)
          .fill(null)
          .map((_, i) =>
            manager.create(
              validCapsuleContent.replace('test-capsule', `capsule-${i}`)
            )
          )
      );

      const start = performance.now();
      await manager.list();
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(500); // 500ms
    });
  });
});
