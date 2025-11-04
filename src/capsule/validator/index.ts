/**
 * Validator for Context Capsules using Zod schema
 */
import { z } from 'zod';
import { ParsedCapsule, CapsuleMetadata } from '../../types/capsule.js';
import { ValidationError } from '../../utils/errors/index.js';

/**
 * Zod schema for capsule source
 */
const CapsuleSourceSchema = z.object({
  type: z.enum(['archon', 'rss', 'api', 'custom']),
  kb_id: z.string().optional(),
  url: z.string().url().optional(),
  config: z.record(z.any()).optional(),
  last_sync: z.date().optional(),
  enabled: z.boolean().optional()
});

/**
 * Zod schema for capsule metadata
 */
const CapsuleMetadataSchema = z.object({
  version: z.string().min(1),
  name: z.string().min(1).max(100).regex(/^[a-zA-Z0-9-_]+$/),
  description: z.string().min(10).max(500),
  author: z.string().email().optional(),
  created: z.date(),
  updated: z.date(),

  // Compatibility
  llms: z.array(z.string()).optional(),
  min_context: z.string().optional(),

  // Version Control
  capsule_version: z.string().regex(/^\d+\.\d+\.\d+$/),
  parent_version: z.string().nullable().optional(),

  // Sources
  sources: z.array(CapsuleSourceSchema).optional(),

  // Additional fields
  tags: z.array(z.string()).optional(),
  category: z.string().optional()
}).passthrough(); // Allow additional custom fields

/**
 * Validates capsule structure and content
 */
export class CapsuleValidator {
  /**
   * Validate parsed capsule
   * @param parsed - Parsed capsule to validate
   * @throws {ValidationError} If validation fails
   */
  async validate(parsed: ParsedCapsule): Promise<void> {
    // Validate metadata schema
    this.validateMetadata(parsed.metadata);

    // Validate content
    this.validateContent(parsed.content);

    // Validate business rules
    this.validateBusinessRules(parsed);
  }

  /**
   * Validate metadata against schema
   * @param metadata - Metadata to validate
   * @throws {ValidationError} If validation fails
   */
  private validateMetadata(metadata: CapsuleMetadata): void {
    try {
      CapsuleMetadataSchema.parse(metadata);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map(e => ({
          path: e.path.join('.'),
          message: e.message
        }));
        throw new ValidationError('Metadata validation failed', { errors });
      }
      throw error;
    }
  }

  /**
   * Validate markdown content
   * @param content - Markdown content to validate
   * @throws {ValidationError} If validation fails
   */
  private validateContent(content: string): void {
    // Check minimum content length
    if (content.trim().length < 50) {
      throw new ValidationError(
        'Content is too short. Minimum 50 characters required.',
        { length: content.length }
      );
    }

    // Check maximum content length (10MB)
    const maxSize = 10 * 1024 * 1024;
    if (content.length > maxSize) {
      throw new ValidationError(
        'Content exceeds maximum size of 10MB',
        { size: content.length, maxSize }
      );
    }

    // Validate content structure
    if (!content.includes('#')) {
      throw new ValidationError(
        'Content must include at least one markdown heading'
      );
    }
  }

  /**
   * Validate business rules
   * @param parsed - Parsed capsule to validate
   * @throws {ValidationError} If validation fails
   */
  private validateBusinessRules(parsed: ParsedCapsule): void {
    const { metadata } = parsed;

    // Check updated is after created
    if (metadata.updated < metadata.created) {
      throw new ValidationError(
        'Updated timestamp cannot be before created timestamp',
        { created: metadata.created, updated: metadata.updated }
      );
    }

    // Validate version format
    const versionParts = metadata.capsule_version.split('.').map(Number);
    if (versionParts.some(v => v < 0 || v > 999)) {
      throw new ValidationError(
        'Version numbers must be between 0 and 999',
        { version: metadata.capsule_version }
      );
    }

    // Validate LLM compatibility if specified
    if (metadata.llms && metadata.llms.length === 0) {
      throw new ValidationError('llms array cannot be empty if specified');
    }

    // Validate sources if present
    if (metadata.sources) {
      metadata.sources.forEach((source, index) => {
        if (source.type === 'archon' && !source.kb_id) {
          throw new ValidationError(
            `Archon source at index ${index} must have kb_id`,
            { source }
          );
        }
        if ((source.type === 'rss' || source.type === 'api') && !source.url) {
          throw new ValidationError(
            `${source.type} source at index ${index} must have url`,
            { source }
          );
        }
      });
    }

    // Validate name uniqueness (will be checked at storage layer)
    if (metadata.name.length < 3) {
      throw new ValidationError(
        'Capsule name must be at least 3 characters long',
        { name: metadata.name }
      );
    }
  }

  /**
   * Validate capsule name format
   * @param name - Name to validate
   * @returns True if valid
   * @throws {ValidationError} If invalid
   */
  validateName(name: string): boolean {
    const nameRegex = /^[a-zA-Z0-9-_]+$/;
    if (!nameRegex.test(name)) {
      throw new ValidationError(
        'Capsule name can only contain letters, numbers, hyphens, and underscores',
        { name }
      );
    }
    if (name.length < 3 || name.length > 100) {
      throw new ValidationError(
        'Capsule name must be between 3 and 100 characters',
        { name, length: name.length }
      );
    }
    return true;
  }

  /**
   * Validate version format
   * @param version - Version string to validate
   * @returns True if valid
   * @throws {ValidationError} If invalid
   */
  validateVersion(version: string): boolean {
    const versionRegex = /^\d+\.\d+\.\d+$/;
    if (!versionRegex.test(version)) {
      throw new ValidationError(
        'Version must follow semver format (e.g., 1.0.0)',
        { version }
      );
    }
    return true;
  }
}
