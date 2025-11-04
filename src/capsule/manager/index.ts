/**
 * Capsule Manager - Core CRUD operations
 */
import { CapsuleParser } from '../parser/index.js';
import { CapsuleValidator } from '../validator/index.js';
import { CapsuleStorage } from '../../storage/agentdb.js';
import { CapsuleVersionManager } from '../versioning/index.js';
import { AgentDatabaseAdapter } from '../../storage/database-adapter.js';
import {
  Capsule,
  CapsuleData,
  CapsuleFilter,
  CapsuleMetadata,
  ParsedCapsule,
  CapsuleVersion,
  CapsuleDiff
} from '../../types/capsule.js';
import { CapsuleError, ValidationError, StorageError } from '../../utils/errors/index.js';
import { randomUUID } from 'crypto';

/**
 * Main manager for capsule operations
 */
export class CapsuleManager {
  private parser: CapsuleParser;
  private validator: CapsuleValidator;
  private storage: CapsuleStorage;
  private versionManager: CapsuleVersionManager;
  private db: AgentDatabaseAdapter;
  private initialized = false;

  constructor(
    parser?: CapsuleParser,
    validator?: CapsuleValidator,
    storage?: CapsuleStorage,
    versionManager?: CapsuleVersionManager,
    dbPath: string = ':memory:'
  ) {
    this.parser = parser || new CapsuleParser();
    this.validator = validator || new CapsuleValidator();

    // Create shared database adapter
    this.db = new AgentDatabaseAdapter(dbPath);

    // Create storage and version manager with shared database
    if (storage) {
      this.storage = storage;
      // Share database if storage doesn't have one
      if (!this.storage.getDatabase()) {
        this.storage.setDatabase(this.db);
      }
    } else {
      this.storage = new CapsuleStorage(this.db);
    }

    if (versionManager) {
      this.versionManager = versionManager;
      // Share database if version manager doesn't have one
      this.versionManager.setDatabase(this.db);
    } else {
      this.versionManager = new CapsuleVersionManager(this.db);
    }
  }

  /**
   * Initialize manager and storage
   * @throws {StorageError} If initialization fails
   */
  async init(): Promise<void> {
    if (this.initialized) {
      return;
    }

    // Initialize shared database
    await this.db.initialize();

    // Initialize storage (which will use the shared database)
    await this.storage.init();

    this.initialized = true;
  }

  /**
   * Create a new capsule from raw content
   * @param input - Raw capsule content (YAML frontmatter + Markdown)
   * @param options - Additional options
   * @returns Created capsule
   * @throws {ParsingError} If parsing fails
   * @throws {ValidationError} If validation fails
   * @throws {ConflictError} If capsule name already exists
   * @throws {StorageError} If storage operation fails
   */
  async create(
    input: string,
    options?: {
      skipValidation?: boolean;
      versionMessage?: string;
    }
  ): Promise<Capsule> {
    this.ensureInitialized();

    try {
      // 1. Parse YAML frontmatter + markdown
      const parsed = await this.parser.parse(input);

      // 2. Validate schema (unless skipped)
      if (!options?.skipValidation) {
        await this.validator.validate(parsed);
      }

      // 3. Prepare capsule data
      const data: CapsuleData = {
        name: parsed.metadata.name,
        description: parsed.metadata.description,
        content: input,
        metadata: parsed.metadata
      };

      // 4. Store in database
      const capsule = await this.storage.createCapsule(data);

      // 5. Create initial version
      try {
        await this.versionManager.commit(
          capsule.id,
          options?.versionMessage || 'Initial creation'
        );
      } catch (error) {
        // Log error but don't fail the creation
        console.warn('Failed to create initial version:', error);
      }

      return capsule;
    } catch (error) {
      // Re-throw known errors
      if (error instanceof CapsuleError) {
        throw error;
      }
      // Wrap unknown errors
      throw new CapsuleError(
        `Failed to create capsule: ${(error as Error).message}`,
        'CREATE_ERROR',
        { originalError: error }
      );
    }
  }

  /**
   * Get capsule by ID
   * @param id - Capsule ID
   * @returns Capsule
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If query fails
   */
  async read(id: string): Promise<Capsule> {
    this.ensureInitialized();
    return this.storage.getCapsule(id);
  }

  /**
   * Get capsule by name
   * @param name - Capsule name
   * @returns Capsule
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If query fails
   */
  async readByName(name: string): Promise<Capsule> {
    this.ensureInitialized();
    return this.storage.getCapsuleByName(name);
  }

  /**
   * Update existing capsule
   * @param id - Capsule ID
   * @param input - Updated capsule content (YAML frontmatter + Markdown)
   * @param options - Additional options
   * @returns Updated capsule
   * @throws {NotFoundError} If capsule not found
   * @throws {ParsingError} If parsing fails
   * @throws {ValidationError} If validation fails
   * @throws {StorageError} If update fails
   */
  async update(
    id: string,
    input: string,
    options?: {
      skipValidation?: boolean;
      versionMessage?: string;
    }
  ): Promise<Capsule> {
    this.ensureInitialized();

    try {
      // 1. Get existing capsule
      const existing = await this.storage.getCapsule(id);

      // 2. Parse new content
      const parsed = await this.parser.parse(input);

      // 3. Validate (unless skipped)
      if (!options?.skipValidation) {
        await this.validator.validate(parsed);
      }

      // 4. Ensure name hasn't changed (or handle rename)
      if (parsed.metadata.name !== existing.name) {
        throw new ValidationError(
          'Capsule name cannot be changed. Use rename operation instead.',
          { oldName: existing.name, newName: parsed.metadata.name }
        );
      }

      // 5. Update storage
      const updates: Partial<CapsuleData> = {
        description: parsed.metadata.description,
        content: input,
        metadata: {
          ...parsed.metadata,
          updated: new Date()
        }
      };

      const updated = await this.storage.updateCapsule(id, updates);

      // 6. Create version
      try {
        await this.versionManager.commit(
          id,
          options?.versionMessage || 'Update capsule',
          {
            content: updates.content,
            metadata: updates.metadata
          }
        );
      } catch (error) {
        // Log error but don't fail the update
        console.warn('Failed to create version:', error);
      }

      return updated;
    } catch (error) {
      if (error instanceof CapsuleError) {
        throw error;
      }
      throw new CapsuleError(
        `Failed to update capsule: ${(error as Error).message}`,
        'UPDATE_ERROR',
        { originalError: error }
      );
    }
  }

  /**
   * Delete capsule
   * @param id - Capsule ID
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If deletion fails
   */
  async delete(id: string): Promise<void> {
    this.ensureInitialized();

    try {
      await this.storage.deleteCapsule(id);
    } catch (error) {
      if (error instanceof CapsuleError) {
        throw error;
      }
      throw new CapsuleError(
        `Failed to delete capsule: ${(error as Error).message}`,
        'DELETE_ERROR',
        { originalError: error }
      );
    }
  }

  /**
   * List capsules with optional filtering
   * @param filter - Query filters
   * @returns Array of capsules
   * @throws {StorageError} If query fails
   */
  async list(filter?: CapsuleFilter): Promise<Capsule[]> {
    this.ensureInitialized();
    return this.storage.listCapsules(filter);
  }

  /**
   * Export capsule to string format
   * @param id - Capsule ID
   * @returns Serialized capsule content
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If query fails
   */
  async export(id: string): Promise<string> {
    this.ensureInitialized();
    const capsule = await this.storage.getCapsule(id);
    return capsule.content;
  }

  /**
   * Import capsule from string format
   * @param input - Capsule content
   * @param options - Import options
   * @returns Imported capsule
   */
  async import(
    input: string,
    options?: {
      overwrite?: boolean;
      skipValidation?: boolean;
    }
  ): Promise<Capsule> {
    this.ensureInitialized();

    try {
      // Parse to get name
      const parsed = await this.parser.parse(input);

      // Check if capsule already exists
      const existing = await this.storage
        .getCapsuleByName(parsed.metadata.name)
        .catch(() => null);

      if (existing) {
        if (!options?.overwrite) {
          throw new ValidationError(
            `Capsule '${parsed.metadata.name}' already exists. Use overwrite option to replace.`,
            { name: parsed.metadata.name }
          );
        }
        // Update existing
        return this.update(existing.id, input, {
          skipValidation: options.skipValidation,
          versionMessage: 'Import (overwrite)'
        });
      }

      // Create new
      return this.create(input, {
        skipValidation: options?.skipValidation,
        versionMessage: 'Import'
      });
    } catch (error) {
      if (error instanceof CapsuleError) {
        throw error;
      }
      throw new CapsuleError(
        `Failed to import capsule: ${(error as Error).message}`,
        'IMPORT_ERROR',
        { originalError: error }
      );
    }
  }

  /**
   * Validate capsule content without creating
   * @param input - Capsule content to validate
   * @returns Validation result with parsed data
   * @throws {ParsingError} If parsing fails
   * @throws {ValidationError} If validation fails
   */
  async validate(input: string): Promise<{
    valid: boolean;
    parsed?: ParsedCapsule;
    errors?: any[];
  }> {
    try {
      const parsed = await this.parser.parse(input);
      await this.validator.validate(parsed);
      return { valid: true, parsed };
    } catch (error) {
      if (error instanceof CapsuleError) {
        return {
          valid: false,
          errors: [
            {
              code: error.code,
              message: error.message,
              details: error.details
            }
          ]
        };
      }
      return {
        valid: false,
        errors: [{ message: (error as Error).message }]
      };
    }
  }

  /**
   * Get version history for a capsule
   * @param capsuleId - Capsule ID
   * @param options - Query options
   * @returns Array of versions in reverse chronological order
   * @throws {StorageError} If query fails
   */
  async getVersionHistory(
    capsuleId: string,
    options?: {
      limit?: number;
      offset?: number;
    }
  ): Promise<CapsuleVersion[]> {
    this.ensureInitialized();
    return this.versionManager.getHistory(capsuleId, options);
  }

  /**
   * Get a specific version
   * @param versionId - Version ID
   * @returns Version
   * @throws {NotFoundError} If version not found
   * @throws {StorageError} If query fails
   */
  async getVersion(versionId: string): Promise<CapsuleVersion> {
    this.ensureInitialized();
    return this.versionManager.getVersion(versionId);
  }

  /**
   * Rollback capsule to a specific version
   * @param capsuleId - Capsule ID
   * @param versionId - Target version ID
   * @returns Updated capsule
   * @throws {NotFoundError} If capsule or version not found
   * @throws {ValidationError} If version doesn't belong to capsule
   * @throws {StorageError} If rollback fails
   */
  async rollback(capsuleId: string, versionId: string): Promise<Capsule> {
    this.ensureInitialized();

    try {
      // Perform rollback
      await this.versionManager.rollback(capsuleId, versionId);

      // Return updated capsule
      return this.storage.getCapsule(capsuleId);
    } catch (error) {
      if (error instanceof CapsuleError) {
        throw error;
      }
      throw new CapsuleError(
        `Failed to rollback capsule: ${(error as Error).message}`,
        'ROLLBACK_ERROR',
        { originalError: error }
      );
    }
  }

  /**
   * Compare two versions of a capsule
   * @param versionId1 - First version ID (older)
   * @param versionId2 - Second version ID (newer)
   * @returns Diff between versions
   * @throws {NotFoundError} If either version not found
   * @throws {ValidationError} If versions belong to different capsules
   * @throws {StorageError} If comparison fails
   */
  async compareVersions(versionId1: string, versionId2: string): Promise<CapsuleDiff> {
    this.ensureInitialized();
    return this.versionManager.diff(versionId1, versionId2);
  }

  /**
   * Close manager and cleanup resources
   */
  async close(): Promise<void> {
    if (this.initialized) {
      await this.storage.close();
      this.initialized = false;
    }
  }

  /**
   * Ensure manager is initialized
   * @private
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new CapsuleError(
        'CapsuleManager not initialized. Call init() first.',
        'NOT_INITIALIZED'
      );
    }
  }
}
