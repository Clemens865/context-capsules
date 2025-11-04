/**
 * Tests for CapsuleStorage
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CapsuleStorage } from '../../src/storage/agentdb.js';
import { NotFoundError, ConflictError, StorageError } from '../../src/utils/errors/index.js';
import { CapsuleData } from '../../src/types/capsule.js';

describe('CapsuleStorage', () => {
  let storage: CapsuleStorage;

  const createValidData = (name = 'test-capsule'): CapsuleData => ({
    name,
    description: 'Test capsule description',
    content: '# Test\nContent here.',
    metadata: {
      version: '1.0',
      name,
      description: 'Test capsule description',
      capsule_version: '1.0.0',
      created: new Date(),
      updated: new Date()
    }
  });

  beforeEach(async () => {
    storage = new CapsuleStorage();
    await storage.init();
  });

  afterEach(async () => {
    await storage.close();
  });

  describe('createCapsule', () => {
    it('should create a new capsule', async () => {
      const data = createValidData();
      const capsule = await storage.createCapsule(data);

      expect(capsule.id).toBeDefined();
      expect(capsule.name).toBe(data.name);
      expect(capsule.description).toBe(data.description);
      expect(capsule.content).toBe(data.content);
      expect(capsule.created_at).toBeInstanceOf(Date);
      expect(capsule.updated_at).toBeInstanceOf(Date);
    });

    it('should throw ConflictError for duplicate name', async () => {
      const data = createValidData();
      await storage.createCapsule(data);

      await expect(storage.createCapsule(data)).rejects.toThrow(ConflictError);
    });
  });

  describe('getCapsule', () => {
    it('should retrieve capsule by ID', async () => {
      const data = createValidData();
      const created = await storage.createCapsule(data);

      const retrieved = await storage.getCapsule(created.id);

      expect(retrieved.id).toBe(created.id);
      expect(retrieved.name).toBe(created.name);
    });

    it('should throw NotFoundError for non-existent ID', async () => {
      await expect(storage.getCapsule('non-existent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('getCapsuleByName', () => {
    it('should retrieve capsule by name', async () => {
      const data = createValidData('unique-name');
      await storage.createCapsule(data);

      const retrieved = await storage.getCapsuleByName('unique-name');

      expect(retrieved.name).toBe('unique-name');
    });

    it('should throw NotFoundError for non-existent name', async () => {
      await expect(storage.getCapsuleByName('non-existent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('updateCapsule', () => {
    it('should update capsule description', async () => {
      const data = createValidData();
      const created = await storage.createCapsule(data);

      const updated = await storage.updateCapsule(created.id, {
        description: 'Updated description'
      });

      expect(updated.description).toBe('Updated description');
      expect(updated.updated_at.getTime()).toBeGreaterThan(created.updated_at.getTime());
    });

    it('should update capsule content', async () => {
      const data = createValidData();
      const created = await storage.createCapsule(data);

      const updated = await storage.updateCapsule(created.id, {
        content: '# Updated\nNew content.'
      });

      expect(updated.content).toBe('# Updated\nNew content.');
    });

    it('should update capsule metadata', async () => {
      const data = createValidData();
      const created = await storage.createCapsule(data);

      const newMetadata = {
        ...data.metadata,
        tags: ['test', 'updated']
      };

      const updated = await storage.updateCapsule(created.id, {
        metadata: newMetadata
      });

      expect(updated.metadata.tags).toEqual(['test', 'updated']);
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(storage.updateCapsule('non-existent', {
        description: 'New description'
      })).rejects.toThrow(NotFoundError);
    });
  });

  describe('deleteCapsule', () => {
    it('should delete capsule', async () => {
      const data = createValidData();
      const created = await storage.createCapsule(data);

      await storage.deleteCapsule(created.id);

      await expect(storage.getCapsule(created.id)).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError for non-existent capsule', async () => {
      await expect(storage.deleteCapsule('non-existent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('listCapsules', () => {
    it('should list all capsules', async () => {
      await storage.createCapsule(createValidData('capsule-1'));
      await storage.createCapsule(createValidData('capsule-2'));
      await storage.createCapsule(createValidData('capsule-3'));

      const list = await storage.listCapsules();

      expect(list).toHaveLength(3);
    });

    it('should filter capsules by name', async () => {
      await storage.createCapsule(createValidData('test-capsule-1'));
      await storage.createCapsule(createValidData('test-capsule-2'));
      await storage.createCapsule(createValidData('another-capsule'));

      const list = await storage.listCapsules({ name: 'test' });

      expect(list).toHaveLength(2);
      expect(list.every(c => c.name.includes('test'))).toBe(true);
    });

    it('should support search across fields', async () => {
      await storage.createCapsule({
        ...createValidData('capsule-1'),
        description: 'Python programming'
      });
      await storage.createCapsule({
        ...createValidData('capsule-2'),
        description: 'JavaScript programming'
      });

      const list = await storage.listCapsules({ search: 'Python' });

      expect(list).toHaveLength(1);
      expect(list[0].description).toContain('Python');
    });

    it('should support pagination', async () => {
      for (let i = 0; i < 10; i++) {
        await storage.createCapsule(createValidData(`capsule-${i}`));
      }

      const page1 = await storage.listCapsules({ limit: 5, offset: 0 });
      const page2 = await storage.listCapsules({ limit: 5, offset: 5 });

      expect(page1).toHaveLength(5);
      expect(page2).toHaveLength(5);
      expect(page1[0].id).not.toBe(page2[0].id);
    });

    it('should return empty array when no capsules exist', async () => {
      const list = await storage.listCapsules();
      expect(list).toHaveLength(0);
    });
  });
});
