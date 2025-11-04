/**
 * Tests for CapsuleValidator
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { CapsuleValidator } from '../../src/capsule/validator/index.js';
import { ValidationError } from '../../src/utils/errors/index.js';
import { ParsedCapsule } from '../../src/types/capsule.js';

describe('CapsuleValidator', () => {
  let validator: CapsuleValidator;

  beforeEach(() => {
    validator = new CapsuleValidator();
  });

  const createValidParsed = (overrides?: any): ParsedCapsule => ({
    metadata: {
      version: '1.0',
      name: 'test-capsule',
      description: 'A valid test capsule for unit testing purposes',
      capsule_version: '1.0.0',
      created: new Date('2025-10-31T10:00:00Z'),
      updated: new Date('2025-10-31T12:00:00Z'),
      ...overrides?.metadata
    },
    content: '# Test Capsule\n\nThis is a test capsule with sufficient content to pass validation.',
    raw: '',
    ...overrides
  });

  describe('validate', () => {
    it('should pass validation for valid capsule', async () => {
      const parsed = createValidParsed();
      await expect(validator.validate(parsed)).resolves.toBeUndefined();
    });

    it('should throw ValidationError for short content', async () => {
      const parsed = createValidParsed({ content: '# Short' });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
      await expect(validator.validate(parsed)).rejects.toThrow(/too short/);
    });

    it('should throw ValidationError for content without headings', async () => {
      const parsed = createValidParsed({
        content: 'Just plain text without any markdown headings but with enough length.'
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
      await expect(validator.validate(parsed)).rejects.toThrow(/heading/);
    });

    it('should throw ValidationError for invalid name format', async () => {
      const parsed = createValidParsed({
        metadata: { name: 'invalid name with spaces' }
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for short name', async () => {
      const parsed = createValidParsed({
        metadata: { name: 'ab' }
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid version format', async () => {
      const parsed = createValidParsed({
        metadata: { capsule_version: '1.0' }
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError when updated is before created', async () => {
      const parsed = createValidParsed({
        metadata: {
          created: new Date('2025-10-31T12:00:00Z'),
          updated: new Date('2025-10-31T10:00:00Z')
        }
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
      await expect(validator.validate(parsed)).rejects.toThrow(/updated/);
    });

    it('should throw ValidationError for empty llms array', async () => {
      const parsed = createValidParsed({
        metadata: { llms: [] }
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for archon source without kb_id', async () => {
      const parsed = createValidParsed({
        metadata: {
          sources: [
            { type: 'archon' as const }
          ]
        }
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
      await expect(validator.validate(parsed)).rejects.toThrow(/kb_id/);
    });

    it('should throw ValidationError for rss source without url', async () => {
      const parsed = createValidParsed({
        metadata: {
          sources: [
            { type: 'rss' as const }
          ]
        }
      });

      await expect(validator.validate(parsed)).rejects.toThrow(ValidationError);
      await expect(validator.validate(parsed)).rejects.toThrow(/url/);
    });

    it('should pass validation with optional fields', async () => {
      const parsed = createValidParsed({
        metadata: {
          author: 'test@example.com',
          llms: ['claude-3', 'gpt-4'],
          tags: ['test', 'development'],
          category: 'testing'
        }
      });

      await expect(validator.validate(parsed)).resolves.toBeUndefined();
    });
  });

  describe('validateName', () => {
    it('should accept valid names', () => {
      expect(validator.validateName('valid-name')).toBe(true);
      expect(validator.validateName('valid_name')).toBe(true);
      expect(validator.validateName('ValidName123')).toBe(true);
    });

    it('should reject names with spaces', () => {
      expect(() => validator.validateName('invalid name')).toThrow(ValidationError);
    });

    it('should reject names with special characters', () => {
      expect(() => validator.validateName('invalid@name')).toThrow(ValidationError);
      expect(() => validator.validateName('invalid.name')).toThrow(ValidationError);
    });

    it('should reject too short names', () => {
      expect(() => validator.validateName('ab')).toThrow(ValidationError);
    });

    it('should reject too long names', () => {
      const longName = 'a'.repeat(101);
      expect(() => validator.validateName(longName)).toThrow(ValidationError);
    });
  });

  describe('validateVersion', () => {
    it('should accept valid semver versions', () => {
      expect(validator.validateVersion('1.0.0')).toBe(true);
      expect(validator.validateVersion('0.1.0')).toBe(true);
      expect(validator.validateVersion('10.20.30')).toBe(true);
    });

    it('should reject invalid version formats', () => {
      expect(() => validator.validateVersion('1.0')).toThrow(ValidationError);
      expect(() => validator.validateVersion('v1.0.0')).toThrow(ValidationError);
      expect(() => validator.validateVersion('1.0.0-beta')).toThrow(ValidationError);
    });
  });
});
