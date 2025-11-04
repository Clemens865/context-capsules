/**
 * Tests for CapsuleManager
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CapsuleManager } from '../../src/capsule/manager/index.js';
import { NotFoundError, ConflictError, ValidationError } from '../../src/utils/errors/index.js';

describe('CapsuleManager', () => {
  let manager: CapsuleManager;

  const validCapsuleInput = `---
version: 1.0
name: test-capsule
description: A test capsule for unit testing purposes
capsule_version: 1.0.0
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z
---

# Test Capsule

This is a test capsule with sufficient content to pass validation.

## Section 1
Some content here.

## Section 2
More content here.
`;

  beforeEach(async () => {
    manager = new CapsuleManager();
    await manager.init();
  });

  afterEach(async () => {
    await manager.close();
  });

  describe('create', () => {
    it('should create a valid capsule', async () => {
      const capsule = await manager.create(validCapsuleInput);

      expect(capsule.id).toBeDefined();
      expect(capsule.name).toBe('test-capsule');
      expect(capsule.description).toBe('A test capsule for unit testing purposes');
      expect(capsule.content).toBe(validCapsuleInput);
      expect(capsule.metadata.name).toBe('test-capsule');
      expect(capsule.created_at).toBeInstanceOf(Date);
      expect(capsule.updated_at).toBeInstanceOf(Date);
    });

    it('should throw ConflictError for duplicate name', async () => {
      await manager.create(validCapsuleInput);

      await expect(manager.create(validCapsuleInput)).rejects.toThrow(ConflictError);
    });

    it('should throw ValidationError for invalid content', async () => {
      const invalidInput = `---
version: 1.0
name: invalid
description: Too short
capsule_version: 1.0.0
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z
---
# Short
`;

      await expect(manager.create(invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should skip validation when option is set', async () => {
      const invalidInput = `---
version: 1.0
name: skip-validation
description: Too short
capsule_version: 1.0.0
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z
---
# Short
`;

      const capsule = await manager.create(invalidInput, { skipValidation: true });
      expect(capsule.name).toBe('skip-validation');
    });
  });

  describe('read', () => {
    it('should read existing capsule by ID', async () => {
      const created = await manager.create(validCapsuleInput);
      const read = await manager.read(created.id);

      expect(read.id).toBe(created.id);
      expect(read.name).toBe(created.name);
      expect(read.content).toBe(created.content);
    });

    it('should throw NotFoundError for non-existent ID', async () => {
      await expect(manager.read('non-existent-id')).rejects.toThrow(NotFoundError);
    });
  });

  describe('readByName', () => {
    it('should read existing capsule by name', async () => {
      await manager.create(validCapsuleInput);
      const read = await manager.readByName('test-capsule');

      expect(read.name).toBe('test-capsule');
    });

    it('should throw NotFoundError for non-existent name', async () => {
      await expect(manager.readByName('non-existent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('update', () => {
    it('should update existing capsule', async () => {
      const created = await manager.create(validCapsuleInput);

      const updatedInput = validCapsuleInput.replace(
        'A test capsule for unit testing purposes',
        'Updated description for testing'
      );

      const updated = await manager.update(created.id, updatedInput);

      expect(updated.id).toBe(created.id);
      expect(updated.description).toBe('Updated description for testing');
      expect(updated.updated_at.getTime()).toBeGreaterThan(created.updated_at.getTime());
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(manager.update('non-existent', validCapsuleInput)).rejects.toThrow(
        NotFoundError
      );
    });

    it('should throw ValidationError when trying to change name', async () => {
      const created = await manager.create(validCapsuleInput);

      const renamedInput = validCapsuleInput.replace('name: test-capsule', 'name: renamed');

      await expect(manager.update(created.id, renamedInput)).rejects.toThrow(ValidationError);
      await expect(manager.update(created.id, renamedInput)).rejects.toThrow(/name cannot be changed/);
    });
  });

  describe('delete', () => {
    it('should delete existing capsule', async () => {
      const created = await manager.create(validCapsuleInput);

      await manager.delete(created.id);

      await expect(manager.read(created.id)).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(manager.delete('non-existent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('should list all capsules', async () => {
      await manager.create(validCapsuleInput);

      const capsule2 = validCapsuleInput.replace('test-capsule', 'test-capsule-2');
      await manager.create(capsule2);

      const list = await manager.list();

      expect(list).toHaveLength(2);
      expect(list.some(c => c.name === 'test-capsule')).toBe(true);
      expect(list.some(c => c.name === 'test-capsule-2')).toBe(true);
    });

    it('should filter capsules by name', async () => {
      await manager.create(validCapsuleInput);

      const capsule2 = validCapsuleInput.replace('test-capsule', 'another-capsule');
      await manager.create(capsule2);

      const list = await manager.list({ name: 'test' });

      expect(list).toHaveLength(1);
      expect(list[0].name).toBe('test-capsule');
    });

    it('should return empty array when no capsules exist', async () => {
      const list = await manager.list();
      expect(list).toHaveLength(0);
    });
  });

  describe('export', () => {
    it('should export capsule content', async () => {
      const created = await manager.create(validCapsuleInput);
      const exported = await manager.export(created.id);

      expect(exported).toBe(validCapsuleInput);
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(manager.export('non-existent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('import', () => {
    it('should import new capsule', async () => {
      const imported = await manager.import(validCapsuleInput);

      expect(imported.name).toBe('test-capsule');
      expect(imported.content).toBe(validCapsuleInput);
    });

    it('should throw ValidationError for duplicate without overwrite', async () => {
      await manager.create(validCapsuleInput);

      await expect(manager.import(validCapsuleInput)).rejects.toThrow(ValidationError);
      await expect(manager.import(validCapsuleInput)).rejects.toThrow(/already exists/);
    });

    it('should overwrite existing capsule with option', async () => {
      await manager.create(validCapsuleInput);

      const updatedInput = validCapsuleInput.replace(
        'A test capsule for unit testing purposes',
        'Updated via import'
      );

      const imported = await manager.import(updatedInput, { overwrite: true });

      expect(imported.name).toBe('test-capsule');
      expect(imported.description).toBe('Updated via import');
    });
  });

  describe('validate', () => {
    it('should return valid true for valid capsule', async () => {
      const result = await manager.validate(validCapsuleInput);

      expect(result.valid).toBe(true);
      expect(result.parsed).toBeDefined();
      expect(result.errors).toBeUndefined();
    });

    it('should return valid false with errors for invalid capsule', async () => {
      const invalidInput = `---
version: 1.0
name: invalid
---
# Short
`;

      const result = await manager.validate(invalidInput);

      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(0);
    });
  });
});
