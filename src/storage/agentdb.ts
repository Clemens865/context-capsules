/**
 * Storage layer using AgentDB (SQLite)
 */
import { Capsule, CapsuleData, CapsuleFilter, CapsuleVersion, CapsuleDeployment } from '../types/capsule.js';
import { StorageError, NotFoundError, ConflictError } from '../utils/errors/index.js';
import { randomUUID } from 'crypto';
import { DatabaseAdapter } from './database-adapter.js';

/**
 * Storage layer for Context Capsules using AgentDB
 */
export class CapsuleStorage {
  private db: DatabaseAdapter | null = null;
  private initialized = false;

  /**
   * Create a new CapsuleStorage instance
   * @param db - Database adapter instance
   */
  constructor(db?: DatabaseAdapter) {
    this.db = db || null;
  }

  /**
   * Set database adapter
   */
  setDatabase(db: DatabaseAdapter): void {
    this.db = db;
    this.initialized = db.isInitialized();
  }

  /**
   * Initialize storage and create schema
   * @throws {StorageError} If initialization fails
   */
  async init(): Promise<void> {
    if (this.initialized) {
      return;
    }

    if (!this.db) {
      throw new StorageError('Database not set. Use setDatabase() before initializing.');
    }

    try {
      await this.createSchema();
      this.initialized = true;
    } catch (error) {
      throw new StorageError(
        `Failed to initialize storage: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Create database schema
   * @private
   */
  private async createSchema(): Promise<void> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      // Execute schema creation - sql.js uses exec for multiple statements
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS capsules (
          id TEXT PRIMARY KEY,
          name TEXT UNIQUE NOT NULL,
          description TEXT,
          content TEXT NOT NULL,
          metadata TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS versions (
          id TEXT PRIMARY KEY,
          capsule_id TEXT NOT NULL,
          version TEXT NOT NULL,
          message TEXT,
          diff TEXT,
          content_snapshot TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          parent_version TEXT,
          FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS deployments (
          id TEXT PRIMARY KEY,
          capsule_id TEXT NOT NULL,
          platform TEXT NOT NULL,
          external_id TEXT,
          status TEXT,
          deployed_at TEXT,
          metadata TEXT,
          FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_capsules_name ON capsules(name);
        CREATE INDEX IF NOT EXISTS idx_versions_capsule ON versions(capsule_id);
        CREATE INDEX IF NOT EXISTS idx_deployments_capsule ON deployments(capsule_id);
      `);

      // Save the database to persist schema
      this.db.save();
    } catch (error) {
      throw new StorageError(
        `Failed to create schema: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Create a new capsule
   * @param data - Capsule data
   * @returns Created capsule
   * @throws {ConflictError} If capsule with name already exists
   * @throws {StorageError} If creation fails
   */
  async createCapsule(data: CapsuleData): Promise<Capsule> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    const id = randomUUID();
    const now = new Date();

    try {
      // Check for name conflict
      const existing = await this.getCapsuleByName(data.name).catch(() => null);
      if (existing) {
        throw new ConflictError(
          `Capsule with name '${data.name}' already exists`,
          { name: data.name }
        );
      }

      // Use prepared statement for safe parameter binding
      const stmt = this.db.prepare(
        `INSERT INTO capsules (id, name, description, content, metadata, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );

      stmt.run(
        id,
        data.name,
        data.description || null,
        data.content,
        JSON.stringify(data.metadata || {}),
        now.toISOString(),
        now.toISOString()
      );

      stmt.finalize();

      // Save database after insert
      this.db.save();

      return {
        id,
        name: data.name,
        description: data.description,
        content: data.content,
        metadata: data.metadata || {},
        created_at: now,
        updated_at: now
      };
    } catch (error) {
      if (error instanceof ConflictError) {
        throw error;
      }
      throw new StorageError(
        `Failed to create capsule: ${(error as Error).message}`,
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
  async getCapsule(id: string): Promise<Capsule> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const stmt = this.db.prepare('SELECT * FROM capsules WHERE id = ?');
      const row = stmt.get(id);
      stmt.finalize();

      if (!row) {
        throw new NotFoundError(`Capsule with id '${id}' not found`, { id });
      }

      return this.rowToCapsule(row);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to get capsule: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Get capsule by name
   * @param name - Capsule name
   * @returns Capsule
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If query fails
   */
  async getCapsuleByName(name: string): Promise<Capsule> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const stmt = this.db.prepare('SELECT * FROM capsules WHERE name = ?');
      const row = stmt.get(name);
      stmt.finalize();

      if (!row) {
        throw new NotFoundError(`Capsule with name '${name}' not found`, { name });
      }

      return this.rowToCapsule(row);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to get capsule: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Update capsule
   * @param id - Capsule ID
   * @param updates - Partial capsule data
   * @returns Updated capsule
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If update fails
   */
  async updateCapsule(id: string, updates: Partial<CapsuleData>): Promise<Capsule> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      // Verify capsule exists
      await this.getCapsule(id);

      const now = new Date();
      const fields: string[] = [];
      const values: any[] = [];

      if (updates.description !== undefined) {
        fields.push('description = ?');
        values.push(updates.description);
      }
      if (updates.content !== undefined) {
        fields.push('content = ?');
        values.push(updates.content);
      }
      if (updates.metadata !== undefined) {
        fields.push('metadata = ?');
        values.push(JSON.stringify(updates.metadata));
      }

      if (fields.length === 0) {
        // No updates to apply
        return this.getCapsule(id);
      }

      fields.push('updated_at = ?');
      values.push(now.toISOString());
      values.push(id);

      const stmt = this.db.prepare(
        `UPDATE capsules SET ${fields.join(', ')} WHERE id = ?`
      );
      stmt.run(...values);
      stmt.finalize();

      // Save database after update
      this.db.save();

      return this.getCapsule(id);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to update capsule: ${(error as Error).message}`,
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
  async deleteCapsule(id: string): Promise<void> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      // Verify capsule exists
      await this.getCapsule(id);

      const stmt = this.db.prepare('DELETE FROM capsules WHERE id = ?');
      stmt.run(id);
      stmt.finalize();

      // Save database after delete
      this.db.save();
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to delete capsule: ${(error as Error).message}`,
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
  async listCapsules(filter?: CapsuleFilter): Promise<Capsule[]> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      let query = 'SELECT * FROM capsules WHERE 1=1';
      const params: any[] = [];

      if (filter?.name) {
        query += ' AND name LIKE ?';
        params.push(`%${filter.name}%`);
      }

      if (filter?.search) {
        query += ' AND (name LIKE ? OR description LIKE ? OR content LIKE ?)';
        params.push(`%${filter.search}%`, `%${filter.search}%`, `%${filter.search}%`);
      }

      query += ' ORDER BY updated_at DESC';

      if (filter?.limit) {
        query += ' LIMIT ?';
        params.push(filter.limit);
      }

      if (filter?.offset) {
        query += ' OFFSET ?';
        params.push(filter.offset);
      }

      const stmt = this.db.prepare(query);
      const rows = stmt.all(...params);
      stmt.finalize();

      return rows.map(row => this.rowToCapsule(row));
    } catch (error) {
      throw new StorageError(
        `Failed to list capsules: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Track a new deployment
   * @param capsuleId - Capsule ID
   * @param platform - Deployment platform
   * @param externalId - External platform ID
   * @param metadata - Additional deployment metadata
   * @returns Created deployment record
   * @throws {NotFoundError} If capsule not found
   * @throws {StorageError} If tracking fails
   */
  async trackDeployment(
    capsuleId: string,
    platform: CapsuleDeployment['platform'],
    externalId?: string,
    metadata?: Record<string, any>
  ): Promise<CapsuleDeployment> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      // Verify capsule exists
      await this.getCapsule(capsuleId);

      const id = randomUUID();
      const now = new Date();

      const stmt = this.db.prepare(
        `INSERT INTO deployments (id, capsule_id, platform, external_id, status, deployed_at, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );

      stmt.run(
        id,
        capsuleId,
        platform,
        externalId || null,
        'deployed',
        now.toISOString(),
        JSON.stringify(metadata || {})
      );

      stmt.finalize();

      // Save database after insert
      this.db.save();

      return {
        id,
        capsule_id: capsuleId,
        platform,
        external_id: externalId,
        status: 'deployed',
        deployed_at: now,
        metadata
      };
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to track deployment: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Get all deployments for a capsule
   * @param capsuleId - Capsule ID
   * @returns Array of deployments
   * @throws {StorageError} If query fails
   */
  async getDeployments(capsuleId: string): Promise<CapsuleDeployment[]> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const stmt = this.db.prepare(
        'SELECT * FROM deployments WHERE capsule_id = ? ORDER BY deployed_at DESC'
      );
      const rows = stmt.all(capsuleId);
      stmt.finalize();

      return rows.map(row => this.rowToDeployment(row));
    } catch (error) {
      throw new StorageError(
        `Failed to get deployments: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Get deployments by platform
   * @param platform - Deployment platform
   * @returns Array of deployments
   * @throws {StorageError} If query fails
   */
  async getDeploymentsByPlatform(
    platform: CapsuleDeployment['platform']
  ): Promise<CapsuleDeployment[]> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const stmt = this.db.prepare(
        'SELECT * FROM deployments WHERE platform = ? ORDER BY deployed_at DESC'
      );
      const rows = stmt.all(platform);
      stmt.finalize();

      return rows.map(row => this.rowToDeployment(row));
    } catch (error) {
      throw new StorageError(
        `Failed to get deployments by platform: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Remove a deployment record
   * @param deploymentId - Deployment ID
   * @throws {NotFoundError} If deployment not found
   * @throws {StorageError} If removal fails
   */
  async removeDeployment(deploymentId: string): Promise<void> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const checkStmt = this.db.prepare('SELECT * FROM deployments WHERE id = ?');
      const row = checkStmt.get(deploymentId);
      checkStmt.finalize();

      if (!row) {
        throw new NotFoundError(
          `Deployment with id '${deploymentId}' not found`,
          { id: deploymentId }
        );
      }

      const deleteStmt = this.db.prepare('DELETE FROM deployments WHERE id = ?');
      deleteStmt.run(deploymentId);
      deleteStmt.finalize();

      // Save database after delete
      this.db.save();
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to remove deployment: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Update deployment status
   * @param deploymentId - Deployment ID
   * @param status - New deployment status
   * @returns Updated deployment
   * @throws {NotFoundError} If deployment not found
   * @throws {StorageError} If update fails
   */
  async updateDeploymentStatus(
    deploymentId: string,
    status: CapsuleDeployment['status']
  ): Promise<CapsuleDeployment> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const checkStmt = this.db.prepare('SELECT * FROM deployments WHERE id = ?');
      const row = checkStmt.get(deploymentId);
      checkStmt.finalize();

      if (!row) {
        throw new NotFoundError(
          `Deployment with id '${deploymentId}' not found`,
          { id: deploymentId }
        );
      }

      const updateStmt = this.db.prepare('UPDATE deployments SET status = ? WHERE id = ?');
      updateStmt.run(status, deploymentId);
      updateStmt.finalize();

      // Save database after update
      this.db.save();

      const getStmt = this.db.prepare('SELECT * FROM deployments WHERE id = ?');
      const updated = getStmt.get(deploymentId);
      getStmt.finalize();

      return this.rowToDeployment(updated);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new StorageError(
        `Failed to update deployment status: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Convert database row to Capsule object
   * @private
   */
  private rowToCapsule(row: any): Capsule {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      content: row.content,
      metadata: JSON.parse(row.metadata),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at)
    };
  }

  /**
   * Convert database row to CapsuleDeployment object
   * @private
   */
  private rowToDeployment(row: any): CapsuleDeployment {
    return {
      id: row.id,
      capsule_id: row.capsule_id,
      platform: row.platform,
      external_id: row.external_id,
      status: row.status,
      deployed_at: new Date(row.deployed_at),
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined
    };
  }

  /**
   * Get database adapter instance
   * @returns Database adapter or null
   */
  getDatabase(): DatabaseAdapter | null {
    return this.db;
  }

  /**
   * Check if storage is initialized
   * @returns True if initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Close database connection
   * @throws {StorageError} If close fails
   */
  async close(): Promise<void> {
    if (this.db) {
      try {
        // Save before closing to persist any pending changes
        this.db.save();
        this.db.close();
        this.db = null;
        this.initialized = false;
      } catch (error) {
        throw new StorageError(
          `Failed to close database: ${(error as Error).message}`,
          { originalError: error }
        );
      }
    }
  }
}
