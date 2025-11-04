/**
 * Parser for Context Capsule YAML frontmatter and Markdown content
 */
import matter from 'gray-matter';
import { CapsuleMetadata, ParsedCapsule } from '../../types/capsule.js';
import { ParsingError } from '../../utils/errors/index.js';

/**
 * Parses Context Capsule format (YAML frontmatter + Markdown)
 */
export class CapsuleParser {
  /**
   * Parse capsule content from string
   * @param input - Raw capsule content with YAML frontmatter and Markdown
   * @returns Parsed capsule with metadata and content separated
   * @throws {ParsingError} If parsing fails
   */
  async parse(input: string): Promise<ParsedCapsule> {
    try {
      // Parse YAML frontmatter and markdown content
      const parsed = matter(input);

      // Validate required fields
      if (!parsed.data || typeof parsed.data !== 'object') {
        throw new ParsingError('Invalid or missing YAML frontmatter');
      }

      // Extract and validate metadata
      const metadata = this.parseMetadata(parsed.data);

      return {
        metadata,
        content: parsed.content.trim(),
        raw: input
      };
    } catch (error) {
      if (error instanceof ParsingError) {
        throw error;
      }
      throw new ParsingError(
        `Failed to parse capsule: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Parse metadata object from YAML frontmatter
   * @param data - Raw metadata from YAML
   * @returns Validated and typed metadata
   * @throws {ParsingError} If required fields are missing
   */
  private parseMetadata(data: any): CapsuleMetadata {
    // Required fields
    if (!data.name || typeof data.name !== 'string') {
      throw new ParsingError('Missing or invalid required field: name');
    }

    if (!data.description || typeof data.description !== 'string') {
      throw new ParsingError('Missing or invalid required field: description');
    }

    if (!data.version) {
      throw new ParsingError('Missing required field: version');
    }

    if (!data.capsule_version) {
      throw new ParsingError('Missing required field: capsule_version');
    }

    // Parse dates
    const created = data.created ? new Date(data.created) : new Date();
    const updated = data.updated ? new Date(data.updated) : new Date();

    // Validate dates
    if (isNaN(created.getTime())) {
      throw new ParsingError('Invalid date format for created field');
    }
    if (isNaN(updated.getTime())) {
      throw new ParsingError('Invalid date format for updated field');
    }

    // Parse sources if present
    const sources = data.sources ? this.parseSources(data.sources) : undefined;

    // Build metadata object
    const metadata: CapsuleMetadata = {
      version: data.version,
      name: data.name,
      description: data.description,
      author: data.author,
      created,
      updated,
      llms: Array.isArray(data.llms) ? data.llms : undefined,
      min_context: data.min_context,
      capsule_version: data.capsule_version,
      parent_version: data.parent_version || null,
      sources,
      tags: Array.isArray(data.tags) ? data.tags : undefined,
      category: data.category,
      ...this.extractCustomFields(data)
    };

    return metadata;
  }

  /**
   * Parse sources array from metadata
   * @param sources - Raw sources array
   * @returns Parsed sources
   */
  private parseSources(sources: any): CapsuleMetadata['sources'] {
    if (!Array.isArray(sources)) {
      throw new ParsingError('sources field must be an array');
    }

    return sources.map((source, index) => {
      if (!source.type) {
        throw new ParsingError(`Missing type in source at index ${index}`);
      }

      return {
        type: source.type,
        kb_id: source.kb_id,
        url: source.url,
        config: source.config,
        last_sync: source.last_sync ? new Date(source.last_sync) : undefined,
        enabled: source.enabled !== false
      };
    });
  }

  /**
   * Extract custom fields not part of the core schema
   * @param data - Raw metadata
   * @returns Custom fields
   */
  private extractCustomFields(data: any): Record<string, any> {
    const coreFields = new Set([
      'version', 'name', 'description', 'author', 'created', 'updated',
      'llms', 'min_context', 'capsule_version', 'parent_version', 'sources',
      'tags', 'category'
    ]);

    const custom: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (!coreFields.has(key)) {
        custom[key] = value;
      }
    }

    return custom;
  }

  /**
   * Serialize capsule back to YAML + Markdown format
   * @param metadata - Capsule metadata
   * @param content - Markdown content
   * @returns Serialized capsule string
   */
  serialize(metadata: CapsuleMetadata, content: string): string {
    // Convert dates to ISO strings for YAML
    const yamlData = {
      ...metadata,
      created: metadata.created.toISOString(),
      updated: metadata.updated.toISOString(),
      sources: metadata.sources?.map(source => ({
        ...source,
        last_sync: source.last_sync?.toISOString()
      }))
    };

    // Use gray-matter to stringify
    const serialized = matter.stringify(content, yamlData);
    return serialized;
  }
}
