/**
 * Version Control System for Context Capsules
 */
import matter from 'gray-matter';
import { CapsuleVersion, CapsuleDiff, Capsule, CapsuleMetadata } from '../../types/capsule.js';
import { StorageError, NotFoundError, ValidationError } from '../../utils/errors/index.js';
import { randomUUID } from 'crypto';
import { DatabaseAdapter } from '../../storage/database-adapter.js';

/**
 * Manages versioning for Context Capsules
 */
export class CapsuleVersionManager {
  private db: DatabaseAdapter | null = null;

  constructor(db?: DatabaseAdapter) {
    this.db = db || null;
  }

  /**
   * Set database instance
   */
  setDatabase(db: DatabaseAdapter): void {
    this.db = db;
  }

  /**
   * Create a new version commit for a capsule
   * @param capsuleId - Capsule ID
   * @param message - Commit message describing changes
   * @param changes - Optional partial changes to compute diff from
   * @returns Created version
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If commit fails
   */
  async commit(
    capsuleId: string,
    message: string,
    changes?: {
      content?: string;
      metadata?: CapsuleMetadata;
    }
  ): Promise<CapsuleVersion> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      // Get current capsule state
      const capsuleRows = await this.db.query(
        'SELECT * FROM capsules WHERE id = ?',
        [capsuleId]
      );

      if (capsuleRows.length === 0) {
        throw new NotFoundError(`Capsule with id '${capsuleId}' not found`, { id: capsuleId });
      }

      const capsule = capsuleRows[0];
      const currentMetadata = JSON.parse(capsule.metadata);
      const currentContent = capsule.content;

      // Get parent version (latest version for this capsule)
      const parentVersionRows = await this.db.query(
        'SELECT version, id FROM versions WHERE capsule_id = ? ORDER BY created_at DESC LIMIT 1',
        [capsuleId]
      );

      const parentVersion = parentVersionRows.length > 0 ? parentVersionRows[0].id : null;

      // Calculate new version number
      const newVersion = this.calculateNextVersion(
        parentVersionRows.length > 0 ? parentVersionRows[0].version : null,
        changes
      );

      // Generate diff
      const diff = await this.generateDiff(
        currentContent,
        currentMetadata,
        changes?.content,
        changes?.metadata
      );

      // Create version record
      const versionId = randomUUID();
      const now = new Date();

      await this.db.execute(
        `INSERT INTO versions (id, capsule_id, version, message, diff, content_snapshot, created_at, parent_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          versionId,
          capsuleId,
          newVersion,
          message,
          JSON.stringify(diff),
          currentContent,
          now.toISOString(),
          parentVersion
        ]
      );

      return {
        id: versionId,
        capsule_id: capsuleId,
        version: newVersion,
        message,
        diff,
        content_snapshot: currentContent,
        created_at: now,
        parent_version: parentVersion
      };
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to commit version: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Get version history for a capsule
   * @param capsuleId - Capsule ID
   * @param options - Query options
   * @returns Array of versions in reverse chronological order
   * @throws {StorageError} If query fails
   */
  async getHistory(
    capsuleId: string,
    options?: {
      limit?: number;
      offset?: number;
    }
  ): Promise<CapsuleVersion[]> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      let query = 'SELECT * FROM versions WHERE capsule_id = ? ORDER BY created_at DESC';
      const params: any[] = [capsuleId];

      if (options?.limit) {
        query += ' LIMIT ?';
        params.push(options.limit);
      }

      if (options?.offset) {
        query += ' OFFSET ?';
        params.push(options.offset);
      }

      const rows = await this.db.query(query, params);
      return rows.map(row => this.rowToVersion(row));
    } catch (error) {
      throw new StorageError(
        `Failed to get version history: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Get a specific version by ID
   * @param versionId - Version ID
   * @returns Version
   * @throws {NotFoundError} If version not found
   * @throws {StorageError} If query fails
   */
  async getVersion(versionId: string): Promise<CapsuleVersion> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const rows = await this.db.query(
        'SELECT * FROM versions WHERE id = ?',
        [versionId]
      );

      if (rows.length === 0) {
        throw new NotFoundError(`Version with id '${versionId}' not found`, { id: versionId });
      }

      return this.rowToVersion(rows[0]);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to get version: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Rollback capsule to a specific version
   * @param capsuleId - Capsule ID
   * @param versionId - Target version ID
   * @returns Updated capsule content
   * @throws {NotFoundError} If capsule or version not found
   * @throws {ValidationError} If version doesn't belong to capsule
   * @throws {StorageError} If rollback fails
   */
  async rollback(capsuleId: string, versionId: string): Promise<string> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      // Get target version
      const version = await this.getVersion(versionId);

      // Validate version belongs to capsule
      if (version.capsule_id !== capsuleId) {
        throw new ValidationError(
          'Version does not belong to the specified capsule',
          { capsuleId, versionId, actualCapsuleId: version.capsule_id }
        );
      }

      // Get capsule to ensure it exists
      const capsuleRows = await this.db.query(
        'SELECT * FROM capsules WHERE id = ?',
        [capsuleId]
      );

      if (capsuleRows.length === 0) {
        throw new NotFoundError(`Capsule with id '${capsuleId}' not found`, { id: capsuleId });
      }

      // Update capsule with snapshot content
      const now = new Date();
      await this.db.execute(
        'UPDATE capsules SET content = ?, updated_at = ? WHERE id = ?',
        [version.content_snapshot, now.toISOString(), capsuleId]
      );

      // Create a new version for the rollback
      await this.commit(capsuleId, `Rollback to version ${version.version}`);

      return version.content_snapshot;
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) {
        throw error;
      }
      throw new StorageError(
        `Failed to rollback: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Compare two versions and generate a diff
   * @param versionId1 - First version ID (older)
   * @param versionId2 - Second version ID (newer)
   * @returns Diff between versions
   * @throws {NotFoundError} If either version not found
   * @throws {ValidationError} If versions belong to different capsules
   * @throws {StorageError} If comparison fails
   */
  async diff(versionId1: string, versionId2: string): Promise<CapsuleDiff> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      // Get both versions
      const version1 = await this.getVersion(versionId1);
      const version2 = await this.getVersion(versionId2);

      // Validate versions belong to same capsule
      if (version1.capsule_id !== version2.capsule_id) {
        throw new ValidationError(
          'Versions belong to different capsules',
          { capsuleId1: version1.capsule_id, capsuleId2: version2.capsule_id }
        );
      }

      // Parse content from snapshots
      const parsed1 = matter(version1.content_snapshot);
      const parsed2 = matter(version2.content_snapshot);

      // Generate diff
      return await this.generateDiff(
        version1.content_snapshot,
        parsed1.data,
        version2.content_snapshot,
        parsed2.data
      );
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ValidationError) {
        throw error;
      }
      throw new StorageError(
        `Failed to generate diff: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Generate diff between two states
   * @private
   */
  private async generateDiff(
    oldContent: string,
    oldMetadata: any,
    newContent?: string,
    newMetadata?: any
  ): Promise<CapsuleDiff> {
    const diff: CapsuleDiff = {};

    // Content diff
    if (newContent !== undefined && newContent !== oldContent) {
      const oldLines = oldContent.split('\n');
      const newLines = newContent.split('\n');

      diff.content = {
        added: this.findAddedLines(oldLines, newLines),
        removed: this.findRemovedLines(oldLines, newLines),
        modified: this.findModifiedLines(oldLines, newLines)
      };
    }

    // Metadata diff
    if (newMetadata !== undefined) {
      const metadataDiff = this.compareMetadata(oldMetadata, newMetadata);
      if (Object.keys(metadataDiff.added || {}).length > 0 ||
          Object.keys(metadataDiff.removed || {}).length > 0 ||
          Object.keys(metadataDiff.modified || {}).length > 0) {
        diff.metadata = metadataDiff;
      }
    }

    return diff;
  }

  /**
   * Compare metadata objects
   * @private
   */
  private compareMetadata(oldMeta: any, newMeta: any): {
    added?: Record<string, any>;
    removed?: Record<string, any>;
    modified?: Record<string, any>;
  } {
    const added: Record<string, any> = {};
    const removed: Record<string, any> = {};
    const modified: Record<string, any> = {};

    // Find added and modified
    for (const key in newMeta) {
      if (!(key in oldMeta)) {
        added[key] = newMeta[key];
      } else if (JSON.stringify(oldMeta[key]) !== JSON.stringify(newMeta[key])) {
        modified[key] = {
          old: oldMeta[key],
          new: newMeta[key]
        };
      }
    }

    // Find removed
    for (const key in oldMeta) {
      if (!(key in newMeta)) {
        removed[key] = oldMeta[key];
      }
    }

    return {
      ...(Object.keys(added).length > 0 && { added }),
      ...(Object.keys(removed).length > 0 && { removed }),
      ...(Object.keys(modified).length > 0 && { modified })
    };
  }

  /**
   * Find added lines in content
   * @private
   */
  private findAddedLines(oldLines: string[], newLines: string[]): string[] {
    const added: string[] = [];
    const oldSet = new Set(oldLines);

    for (let i = 0; i < newLines.length; i++) {
      const line = newLines[i];
      if (!oldSet.has(line) && line.trim()) {
        added.push(`+${i + 1}: ${line}`);
      }
    }

    return added;
  }

  /**
   * Find removed lines in content
   * @private
   */
  private findRemovedLines(oldLines: string[], newLines: string[]): string[] {
    const removed: string[] = [];
    const newSet = new Set(newLines);

    for (let i = 0; i < oldLines.length; i++) {
      const line = oldLines[i];
      if (!newSet.has(line) && line.trim()) {
        removed.push(`-${i + 1}: ${line}`);
      }
    }

    return removed;
  }

  /**
   * Find modified lines in content (lines that changed position or content)
   * @private
   */
  private findModifiedLines(oldLines: string[], newLines: string[]): string[] {
    const modified: string[] = [];
    const maxLen = Math.min(oldLines.length, newLines.length);

    for (let i = 0; i < maxLen; i++) {
      if (oldLines[i] !== newLines[i] && oldLines[i].trim() && newLines[i].trim()) {
        // Check if line exists elsewhere (moved)
        if (newLines.includes(oldLines[i])) {
          modified.push(`~${i + 1}: ${oldLines[i]} → ${newLines[i]} (moved)`);
        } else {
          modified.push(`~${i + 1}: ${oldLines[i]} → ${newLines[i]}`);
        }
      }
    }

    return modified;
  }

  /**
   * Calculate next version number using semver
   * @private
   */
  private calculateNextVersion(
    currentVersion: string | null,
    changes?: {
      content?: string;
      metadata?: CapsuleMetadata;
    }
  ): string {
    if (!currentVersion) {
      return '1.0.0';
    }

    const parts = currentVersion.split('.').map(Number);
    const [major, minor, patch] = parts;

    // If no changes provided, increment patch
    if (!changes) {
      return `${major}.${minor}.${patch + 1}`;
    }

    // Check for breaking changes (major version bump)
    if (changes.metadata) {
      const hasBreakingChange =
        changes.metadata.version !== undefined ||
        changes.metadata.llms !== undefined ||
        changes.metadata.min_context !== undefined;

      if (hasBreakingChange) {
        return `${major + 1}.0.0`;
      }
    }

    // Check for new features (minor version bump)
    if (changes.metadata?.sources !== undefined) {
      return `${major}.${minor + 1}.0`;
    }

    // Default to patch increment
    return `${major}.${minor}.${patch + 1}`;
  }

  /**
   * Convert database row to CapsuleVersion object
   * @private
   */
  private rowToVersion(row: any): CapsuleVersion {
    return {
      id: row.id,
      capsule_id: row.capsule_id,
      version: row.version,
      message: row.message,
      diff: JSON.parse(row.diff),
      content_snapshot: row.content_snapshot,
      created_at: new Date(row.created_at),
      parent_version: row.parent_version || null
    };
  }
}
