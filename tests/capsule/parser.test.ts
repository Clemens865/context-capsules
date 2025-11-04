/**
 * Tests for CapsuleParser
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { CapsuleParser } from '../../src/capsule/parser/index.js';
import { ParsingError } from '../../src/utils/errors/index.js';

describe('CapsuleParser', () => {
  let parser: CapsuleParser;

  beforeEach(() => {
    parser = new CapsuleParser();
  });

  describe('parse', () => {
    it('should parse valid capsule with YAML frontmatter and markdown', async () => {
      const input = `---
version: 1.0
name: test-capsule
description: A test capsule for unit testing
capsule_version: 1.0.0
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z
---

# Test Capsule

This is test content.

## Section 1
Content here.
`;

      const result = await parser.parse(input);

      expect(result.metadata.name).toBe('test-capsule');
      expect(result.metadata.description).toBe('A test capsule for unit testing');
      expect(result.metadata.version).toBe('1.0');
      expect(result.metadata.capsule_version).toBe('1.0.0');
      expect(result.content).toContain('# Test Capsule');
      expect(result.raw).toBe(input);
    });

    it('should parse capsule with optional fields', async () => {
      const input = `---
version: 1.0
name: advanced-capsule
description: Advanced capsule with all fields
author: test@example.com
capsule_version: 2.1.3
llms: [claude-3, gpt-4]
min_context: 32k
tags: [test, advanced]
category: development
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z
---

# Advanced Capsule
Content here.
`;

      const result = await parser.parse(input);

      expect(result.metadata.author).toBe('test@example.com');
      expect(result.metadata.llms).toEqual(['claude-3', 'gpt-4']);
      expect(result.metadata.min_context).toBe('32k');
      expect(result.metadata.tags).toEqual(['test', 'advanced']);
      expect(result.metadata.category).toBe('development');
    });

    it('should parse capsule with sources', async () => {
      const input = `---
version: 1.0
name: sourced-capsule
description: Capsule with data sources
capsule_version: 1.0.0
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z
sources:
  - type: archon
    kb_id: kb-123
    last_sync: 2025-10-31T10:00:00Z
  - type: rss
    url: https://example.com/feed.xml
    enabled: true
---

# Sourced Capsule
`;

      const result = await parser.parse(input);

      expect(result.metadata.sources).toHaveLength(2);
      expect(result.metadata.sources![0].type).toBe('archon');
      expect(result.metadata.sources![0].kb_id).toBe('kb-123');
      expect(result.metadata.sources![1].type).toBe('rss');
      expect(result.metadata.sources![1].url).toBe('https://example.com/feed.xml');
    });

    it('should throw ParsingError for missing frontmatter', async () => {
      const input = '# Just Markdown\nNo frontmatter here.';

      await expect(parser.parse(input)).rejects.toThrow(ParsingError);
    });

    it('should throw ParsingError for missing required fields', async () => {
      const input = `---
version: 1.0
name: incomplete
---
Content`;

      await expect(parser.parse(input)).rejects.toThrow(ParsingError);
      await expect(parser.parse(input)).rejects.toThrow(/description/);
    });

    it('should throw ParsingError for invalid date format', async () => {
      const input = `---
version: 1.0
name: bad-dates
description: Test capsule
capsule_version: 1.0.0
created: not-a-date
updated: 2025-10-31T12:00:00Z
---
Content`;

      await expect(parser.parse(input)).rejects.toThrow(ParsingError);
      await expect(parser.parse(input)).rejects.toThrow(/date format/);
    });
  });

  describe('serialize', () => {
    it('should serialize capsule back to YAML + Markdown format', () => {
      const metadata = {
        version: '1.0',
        name: 'test-capsule',
        description: 'Test description',
        capsule_version: '1.0.0',
        created: new Date('2025-10-31T10:00:00Z'),
        updated: new Date('2025-10-31T12:00:00Z')
      };
      const content = '# Test\nContent here.';

      const result = parser.serialize(metadata, content);

      expect(result).toContain('---');
      expect(result).toContain('name: test-capsule');
      expect(result).toContain('# Test');
      expect(result).toContain('Content here.');
    });

    it('should serialize sources with dates', () => {
      const metadata = {
        version: '1.0',
        name: 'test',
        description: 'Test',
        capsule_version: '1.0.0',
        created: new Date('2025-10-31T10:00:00Z'),
        updated: new Date('2025-10-31T12:00:00Z'),
        sources: [
          {
            type: 'archon' as const,
            kb_id: 'kb-123',
            last_sync: new Date('2025-10-31T10:00:00Z')
          }
        ]
      };

      const result = parser.serialize(metadata, 'Content');

      expect(result).toContain('sources:');
      expect(result).toContain('kb_id: kb-123');
    });
  });

  describe('extractCustomFields', () => {
    it('should extract custom fields not in core schema', async () => {
      const input = `---
version: 1.0
name: custom-fields
description: Test custom fields
capsule_version: 1.0.0
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z
custom_field_1: value1
custom_field_2: value2
---
Content`;

      const result = await parser.parse(input);

      expect(result.metadata.custom_field_1).toBe('value1');
      expect(result.metadata.custom_field_2).toBe('value2');
    });
  });
});
