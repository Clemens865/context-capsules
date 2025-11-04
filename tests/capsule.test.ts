/**
 * Unit tests for capsule functionality
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CapsuleManager } from '../src/capsule/manager';
import { parseCapsuleFile } from '../src/capsule/parser';
import { AgentDBStorage } from '../src/storage/agentdb';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('CapsuleParser', () => {
  let testDir: string;
  let testFile: string;

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'capsule-test-'));
    testFile = path.join(testDir, 'test.md');
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('should parse valid capsule file', async () => {
    const content = `---
name: Test Capsule
version: 1.0.0
description: A test capsule
author: Test Author
tags:
  - test
  - example
---

# Test Content

This is test content.`;

    await fs.writeFile(testFile, content);
    const result = await parseCapsuleFile(testFile);

    expect(result.metadata.name).toBe('Test Capsule');
    expect(result.metadata.version).toBe('1.0.0');
    expect(result.metadata.description).toBe('A test capsule');
    expect(result.metadata.author).toBe('Test Author');
    expect(result.metadata.tags).toEqual(['test', 'example']);
    expect(result.content).toContain('# Test Content');
  });

  it('should fail on missing required fields', async () => {
    const content = `---
name: Test
---

Content`;

    await fs.writeFile(testFile, content);
    await expect(parseCapsuleFile(testFile)).rejects.toThrow('Invalid capsule metadata');
  });
});

describe('CapsuleManager', () => {
  let manager: CapsuleManager;
  let storage: AgentDBStorage;
  let testDir: string;
  let testFile: string;

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'capsule-test-'));
    const dbPath = path.join(testDir, 'test.db');
    storage = new AgentDBStorage(dbPath);
    manager = new CapsuleManager(storage);

    testFile = path.join(testDir, 'test.md');
    const content = `---
name: Test Capsule
version: 1.0.0
description: A test capsule for unit testing
author: Test Suite
tags:
  - test
  - unit-test
---

# Test Capsule

This is a test capsule used in unit tests.`;

    await fs.writeFile(testFile, content);
  });

  afterEach(async () => {
    await storage.close();
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('should create a capsule', async () => {
    const capsule = await manager.create({
      name: 'Test Capsule',
      filePath: testFile,
    });

    expect(capsule).toBeDefined();
    expect(capsule.id).toBeDefined();
    expect(capsule.metadata.name).toBe('Test Capsule');
    expect(capsule.metadata.version).toBe('1.0.0');
  });

  it('should list capsules', async () => {
    await manager.create({
      name: 'Test Capsule 1',
      filePath: testFile,
    });

    const capsules = await manager.list();
    expect(capsules.length).toBeGreaterThan(0);
    expect(capsules[0].name).toBe('Test Capsule 1');
  });

  it('should get capsule by name', async () => {
    const created = await manager.create({
      name: 'Test Capsule',
      filePath: testFile,
    });

    const capsule = await manager.getByName('Test Capsule');
    expect(capsule).toBeDefined();
    expect(capsule?.id).toBe(created.id);
  });

  it('should get capsule info by ID', async () => {
    const created = await manager.create({
      name: 'Test Capsule',
      filePath: testFile,
    });

    const info = await manager.info(created.id);
    expect(info).toBeDefined();
    expect(info?.metadata.name).toBe('Test Capsule');
  });

  it('should get capsule info by name', async () => {
    await manager.create({
      name: 'Test Capsule',
      filePath: testFile,
    });

    const info = await manager.info('Test Capsule');
    expect(info).toBeDefined();
    expect(info?.metadata.name).toBe('Test Capsule');
  });

  it('should prevent duplicate capsule names', async () => {
    await manager.create({
      name: 'Duplicate Test',
      filePath: testFile,
    });

    await expect(
      manager.create({
        name: 'Duplicate Test',
        filePath: testFile,
      })
    ).rejects.toThrow('already exists');
  });

  it('should delete a capsule', async () => {
    const created = await manager.create({
      name: 'To Delete',
      filePath: testFile,
    });

    await manager.delete(created.id);
    const capsule = await manager.get(created.id);
    expect(capsule).toBeNull();
  });
});
