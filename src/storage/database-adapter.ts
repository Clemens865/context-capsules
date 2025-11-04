/**
 * Database adapter that bridges AgentDB (sql.js) with version manager interface
 */
import { createDatabase } from 'agentdb';
import { StorageError } from '../utils/errors/index.js';

/**
 * AgentDB instance interface (sql.js-based)
 */
interface AgentDBInstance {
  prepare(sql: string): PreparedStatement;
  exec(sql: string): any[];
  close(): void;
  save(): void;
}

interface PreparedStatement {
  run(...params: any[]): { changes: number; lastInsertRowid: number };
  get(...params: any[]): any | undefined;
  all(...params: any[]): any[];
  finalize(): void;
}

/**
 * Adapter interface for version manager compatibility
 */
export interface DatabaseAdapter {
  // AgentDB methods (for CapsuleStorage)
  prepare(sql: string): PreparedStatement;
  exec(sql: string): any[];
  close(): void;
  save(): void;

  // Additional methods (for CapsuleVersionManager)
  query(sql: string, params?: any[]): Promise<any[]>;
  execute(sql: string, params?: any[]): Promise<any>;

  // Status and lifecycle
  initialize(): Promise<void>;
  isInitialized(): boolean;
}

/**
 * Database adapter that wraps AgentDB and provides both interfaces
 */
export class AgentDatabaseAdapter implements DatabaseAdapter {
  private db: AgentDBInstance | null = null;
  private initialized = false;

  constructor(private dbPath: string = ':memory:') {}

  /**
   * Initialize database
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      this.db = await createDatabase(this.dbPath) as AgentDBInstance;
      this.initialized = true;
    } catch (error) {
      throw new StorageError(
        `Failed to initialize database: ${(error as Error).message}`,
        { originalError: error }
      );
    }
  }

  /**
   * Check if database is initialized
   */
  isInitialized(): boolean {
    return this.initialized && this.db !== null;
  }

  /**
   * Prepare a SQL statement (AgentDB interface)
   */
  prepare(sql: string): PreparedStatement {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }
    return this.db.prepare(sql);
  }

  /**
   * Execute SQL directly (AgentDB interface)
   */
  exec(sql: string): any[] {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }
    return this.db.exec(sql);
  }

  /**
   * Save database to disk (AgentDB interface)
   */
  save(): void {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }
    this.db.save();
  }

  /**
   * Query database with parameters (VersionManager interface)
   * Returns array of rows
   */
  async query(sql: string, params?: any[]): Promise<any[]> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const stmt = this.db.prepare(sql);
      const rows = params && params.length > 0 ? stmt.all(...params) : stmt.all();
      stmt.finalize();
      return rows;
    } catch (error) {
      throw new StorageError(
        `Query failed: ${(error as Error).message}`,
        { sql, params, originalError: error }
      );
    }
  }

  /**
   * Execute statement with parameters (VersionManager interface)
   * For INSERT, UPDATE, DELETE operations
   */
  async execute(sql: string, params?: any[]): Promise<any> {
    if (!this.db) {
      throw new StorageError('Database not initialized');
    }

    try {
      const stmt = this.db.prepare(sql);
      const result = params && params.length > 0 ? stmt.run(...params) : stmt.run();
      stmt.finalize();

      // Auto-save after write operations
      this.save();

      return result;
    } catch (error) {
      throw new StorageError(
        `Execute failed: ${(error as Error).message}`,
        { sql, params, originalError: error }
      );
    }
  }

  /**
   * Close database connection
   */
  close(): void {
    if (this.db) {
      try {
        this.save();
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

  /**
   * Get the raw database instance (for advanced use cases)
   */
  getRawInstance(): AgentDBInstance | null {
    return this.db;
  }
}
