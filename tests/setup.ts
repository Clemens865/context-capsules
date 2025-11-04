/**
 * Global test setup file
 * Runs before all tests
 */

import { beforeAll, afterAll, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';

// Test database path
const TEST_DB_DIR = path.join(__dirname, '../.test-data');

beforeAll(async () => {
  // Create test data directory
  await fs.mkdir(TEST_DB_DIR, { recursive: true });

  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.CAPSULE_DB_PATH = path.join(TEST_DB_DIR, 'test.db');

  console.log('Test environment initialized');
});

afterEach(async () => {
  // Clean up test database after each test
  const dbPath = process.env.CAPSULE_DB_PATH;
  if (dbPath) {
    try {
      await fs.unlink(dbPath);
    } catch (error) {
      // Ignore if file doesn't exist
    }
  }
});

afterAll(async () => {
  // Clean up test directory
  try {
    await fs.rm(TEST_DB_DIR, { recursive: true, force: true });
  } catch (error) {
    console.warn('Failed to clean up test directory:', error);
  }

  console.log('Test environment cleaned up');
});
