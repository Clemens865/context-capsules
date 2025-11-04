/**
 * Credential Management for Context Capsule Adapters
 *
 * This module provides secure credential storage and retrieval for
 * deployment adapters. It implements a layered security approach with
 * multiple credential sources and encryption support.
 *
 * Security Architecture:
 * - Defense in depth: Multiple security layers
 * - Principle of least privilege: Credentials only where needed
 * - Separation of concerns: Storage separate from usage
 * - Encryption at rest: Optional encryption for sensitive data
 *
 * Credential Sources (in priority order):
 * 1. Environment variables (highest priority)
 * 2. Configuration file (~/.context-capsules/config.json)
 * 3. System keychain (macOS Keychain, Windows Credential Manager)
 * 4. Encrypted credential store (custom encryption)
 *
 * Design Patterns:
 * - Strategy Pattern: Different credential storage strategies
 * - Chain of Responsibility: Try sources in order until found
 * - Template Method: Common credential operations
 */

import { homedir } from 'os';
import { join } from 'path';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { logger } from './logger.js';

/**
 * Credential storage options
 */
export interface CredentialStorageOptions {
  /** Use environment variables */
  useEnv?: boolean;

  /** Use config file */
  useConfigFile?: boolean;

  /** Use system keychain (if available) */
  useKeychain?: boolean;

  /** Encrypt credentials in config file */
  encrypt?: boolean;

  /** Custom encryption key */
  encryptionKey?: string;

  /** Config file path override */
  configPath?: string;
}

/**
 * Credential entry
 */
export interface Credential {
  /** Credential key/name */
  key: string;

  /** Credential value */
  value: string;

  /** When credential was created */
  createdAt: Date;

  /** When credential was last updated */
  updatedAt: Date;

  /** Credential source */
  source: CredentialSource;

  /** Additional metadata */
  metadata?: Record<string, any>;
}

/**
 * Credential source type
 */
export type CredentialSource =
  | 'environment'
  | 'config_file'
  | 'keychain'
  | 'encrypted_store'
  | 'memory';

/**
 * Credential validation result
 */
export interface CredentialValidationResult {
  /** Whether credential is valid */
  valid: boolean;

  /** Validation error message */
  error?: string;

  /** Credential source that was validated */
  source?: CredentialSource;
}

/**
 * Default configuration directory
 */
const DEFAULT_CONFIG_DIR = join(homedir(), '.context-capsules');
const DEFAULT_CONFIG_FILE = join(DEFAULT_CONFIG_DIR, 'config.json');

/**
 * Environment variable prefixes for adapter credentials
 */
const ENV_PREFIX = 'CAPSULE_';

/**
 * Credential Manager
 *
 * Manages secure storage and retrieval of adapter credentials.
 * Implements a chain of responsibility pattern to check multiple
 * credential sources in priority order.
 */
export class CredentialManager {
  private options: Required<CredentialStorageOptions>;
  private configPath: string;
  private memoryStore: Map<string, Credential> = new Map();

  /**
   * Constructor
   *
   * @param options - Credential storage options
   */
  constructor(options: CredentialStorageOptions = {}) {
    this.options = {
      useEnv: options.useEnv ?? true,
      useConfigFile: options.useConfigFile ?? true,
      useKeychain: options.useKeychain ?? false, // Disabled by default
      encrypt: options.encrypt ?? false,
      encryptionKey: options.encryptionKey ?? this.generateDefaultKey(),
      configPath: options.configPath ?? DEFAULT_CONFIG_FILE
    };

    this.configPath = this.options.configPath;
    this.ensureConfigDirectory();
  }

  /**
   * Get a credential by key
   *
   * Checks credential sources in priority order:
   * 1. Memory store (runtime cache)
   * 2. Environment variables
   * 3. Config file
   * 4. System keychain (if enabled)
   *
   * @param key - Credential key
   * @returns Credential value or null if not found
   */
  public get(key: string): string | null {
    // 1. Check memory store first (fastest)
    const memoryCred = this.memoryStore.get(key);
    if (memoryCred) {
      logger.debug(`Credential '${key}' found in memory`);
      return memoryCred.value;
    }

    // 2. Check environment variables
    if (this.options.useEnv) {
      const envValue = this.getFromEnvironment(key);
      if (envValue) {
        logger.debug(`Credential '${key}' found in environment`);
        // Cache in memory for faster subsequent access
        this.cacheCredential(key, envValue, 'environment');
        return envValue;
      }
    }

    // 3. Check config file
    if (this.options.useConfigFile) {
      const configValue = this.getFromConfigFile(key);
      if (configValue) {
        logger.debug(`Credential '${key}' found in config file`);
        this.cacheCredential(key, configValue, 'config_file');
        return configValue;
      }
    }

    // 4. Check system keychain (if enabled)
    if (this.options.useKeychain) {
      const keychainValue = this.getFromKeychain(key);
      if (keychainValue) {
        logger.debug(`Credential '${key}' found in keychain`);
        this.cacheCredential(key, keychainValue, 'keychain');
        return keychainValue;
      }
    }

    logger.debug(`Credential '${key}' not found in any source`);
    return null;
  }

  /**
   * Set a credential
   *
   * Stores credential in the configured storage backend.
   * Defaults to config file if enabled, otherwise memory only.
   *
   * @param key - Credential key
   * @param value - Credential value
   * @param source - Optional source override
   * @returns True if stored successfully
   */
  public set(key: string, value: string, source?: CredentialSource): boolean {
    const credential: Credential = {
      key,
      value,
      createdAt: new Date(),
      updatedAt: new Date(),
      source: source ?? (this.options.useConfigFile ? 'config_file' : 'memory')
    };

    // Always cache in memory
    this.memoryStore.set(key, credential);

    // Store in persistent backend if enabled
    if (this.options.useConfigFile && credential.source === 'config_file') {
      return this.setInConfigFile(key, value);
    }

    if (this.options.useKeychain && credential.source === 'keychain') {
      return this.setInKeychain(key, value);
    }

    logger.debug(`Credential '${key}' stored in memory`);
    return true;
  }

  /**
   * Delete a credential
   *
   * @param key - Credential key to delete
   * @returns True if deleted successfully
   */
  public delete(key: string): boolean {
    // Remove from memory
    this.memoryStore.delete(key);

    // Remove from config file
    if (this.options.useConfigFile) {
      this.deleteFromConfigFile(key);
    }

    // Remove from keychain
    if (this.options.useKeychain) {
      this.deleteFromKeychain(key);
    }

    logger.debug(`Credential '${key}' deleted`);
    return true;
  }

  /**
   * List all credential keys
   *
   * @returns Array of credential keys
   */
  public list(): string[] {
    const keys = new Set<string>();

    // Add from memory
    for (const key of this.memoryStore.keys()) {
      keys.add(key);
    }

    // Add from config file
    if (this.options.useConfigFile) {
      const configKeys = this.listFromConfigFile();
      configKeys.forEach(k => keys.add(k));
    }

    // Add from environment (scan for prefixed vars)
    if (this.options.useEnv) {
      const envKeys = this.listFromEnvironment();
      envKeys.forEach(k => keys.add(k));
    }

    return Array.from(keys);
  }

  /**
   * Validate a credential
   *
   * Checks if credential exists and optionally validates its format
   *
   * @param key - Credential key
   * @param validator - Optional validation function
   * @returns Validation result
   */
  public validate(
    key: string,
    validator?: (value: string) => boolean
  ): CredentialValidationResult {
    const value = this.get(key);

    if (!value) {
      return {
        valid: false,
        error: `Credential '${key}' not found`
      };
    }

    if (validator && !validator(value)) {
      return {
        valid: false,
        error: `Credential '${key}' failed validation`,
        source: this.memoryStore.get(key)?.source
      };
    }

    return {
      valid: true,
      source: this.memoryStore.get(key)?.source
    };
  }

  /**
   * Clear all credentials from memory cache
   */
  public clearCache(): void {
    this.memoryStore.clear();
    logger.debug('Credential cache cleared');
  }

  // ============================================================================
  // Private Methods - Credential Sources
  // ============================================================================

  /**
   * Get credential from environment variable
   */
  private getFromEnvironment(key: string): string | null {
    // Try with prefix first
    const envKey = `${ENV_PREFIX}${key.toUpperCase()}`;
    const value = process.env[envKey];

    if (value) {
      return value;
    }

    // Try without prefix
    const directValue = process.env[key];
    return directValue || null;
  }

  /**
   * List credentials from environment variables
   */
  private listFromEnvironment(): string[] {
    const keys: string[] = [];
    const prefix = ENV_PREFIX;

    for (const key in process.env) {
      if (key.startsWith(prefix)) {
        keys.push(key.substring(prefix.length).toLowerCase());
      }
    }

    return keys;
  }

  /**
   * Get credential from config file
   */
  private getFromConfigFile(key: string): string | null {
    try {
      if (!existsSync(this.configPath)) {
        return null;
      }

      const content = readFileSync(this.configPath, 'utf-8');
      const config = JSON.parse(content);

      if (config.credentials && config.credentials[key]) {
        const value = config.credentials[key];

        // Decrypt if encrypted
        if (this.options.encrypt && value.startsWith('enc:')) {
          return this.decrypt(value.substring(4));
        }

        return value;
      }

      return null;
    } catch (error) {
      logger.error(`Failed to read config file: ${error}`);
      return null;
    }
  }

  /**
   * Set credential in config file
   */
  private setInConfigFile(key: string, value: string): boolean {
    try {
      let config: any = { credentials: {} };

      // Read existing config
      if (existsSync(this.configPath)) {
        const content = readFileSync(this.configPath, 'utf-8');
        config = JSON.parse(content);
      }

      // Initialize credentials object if needed
      if (!config.credentials) {
        config.credentials = {};
      }

      // Encrypt if enabled
      let storedValue = value;
      if (this.options.encrypt) {
        storedValue = 'enc:' + this.encrypt(value);
      }

      // Set credential
      config.credentials[key] = storedValue;

      // Write config
      writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf-8');
      logger.debug(`Credential '${key}' saved to config file`);

      return true;
    } catch (error) {
      logger.error(`Failed to save credential to config file: ${error}`);
      return false;
    }
  }

  /**
   * Delete credential from config file
   */
  private deleteFromConfigFile(key: string): boolean {
    try {
      if (!existsSync(this.configPath)) {
        return true;
      }

      const content = readFileSync(this.configPath, 'utf-8');
      const config = JSON.parse(content);

      if (config.credentials && config.credentials[key]) {
        delete config.credentials[key];
        writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf-8');
        return true;
      }

      return false;
    } catch (error) {
      logger.error(`Failed to delete credential from config file: ${error}`);
      return false;
    }
  }

  /**
   * List credentials from config file
   */
  private listFromConfigFile(): string[] {
    try {
      if (!existsSync(this.configPath)) {
        return [];
      }

      const content = readFileSync(this.configPath, 'utf-8');
      const config = JSON.parse(content);

      if (config.credentials) {
        return Object.keys(config.credentials);
      }

      return [];
    } catch (error) {
      logger.error(`Failed to list credentials from config file: ${error}`);
      return [];
    }
  }

  /**
   * Get credential from system keychain
   *
   * Note: This is a placeholder. Real implementation would use:
   * - macOS: keychain-access or keytar
   * - Windows: node-credential-manager
   * - Linux: libsecret
   */
  private getFromKeychain(key: string): string | null {
    // TODO: Implement keychain integration
    logger.debug('Keychain storage not yet implemented');
    return null;
  }

  /**
   * Set credential in system keychain
   */
  private setInKeychain(key: string, value: string): boolean {
    // TODO: Implement keychain integration
    logger.debug('Keychain storage not yet implemented');
    return false;
  }

  /**
   * Delete credential from system keychain
   */
  private deleteFromKeychain(key: string): boolean {
    // TODO: Implement keychain integration
    logger.debug('Keychain storage not yet implemented');
    return false;
  }

  // ============================================================================
  // Private Methods - Encryption
  // ============================================================================

  /**
   * Encrypt a value
   *
   * Note: This is a simple XOR encryption for demonstration.
   * In production, use a proper encryption library like crypto.
   */
  private encrypt(value: string): string {
    const key = this.options.encryptionKey;
    let encrypted = '';

    for (let i = 0; i < value.length; i++) {
      encrypted += String.fromCharCode(
        value.charCodeAt(i) ^ key.charCodeAt(i % key.length)
      );
    }

    return Buffer.from(encrypted).toString('base64');
  }

  /**
   * Decrypt a value
   */
  private decrypt(value: string): string {
    const key = this.options.encryptionKey;
    const encrypted = Buffer.from(value, 'base64').toString();
    let decrypted = '';

    for (let i = 0; i < encrypted.length; i++) {
      decrypted += String.fromCharCode(
        encrypted.charCodeAt(i) ^ key.charCodeAt(i % key.length)
      );
    }

    return decrypted;
  }

  /**
   * Generate default encryption key
   */
  private generateDefaultKey(): string {
    // Use machine-specific identifier as default key
    // In production, this should be more sophisticated
    return `context-capsules-${homedir()}`;
  }

  // ============================================================================
  // Private Methods - Utilities
  // ============================================================================

  /**
   * Ensure config directory exists
   */
  private ensureConfigDirectory(): void {
    const dir = join(this.configPath, '..');
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
      logger.debug(`Created config directory: ${dir}`);
    }
  }

  /**
   * Cache credential in memory
   */
  private cacheCredential(key: string, value: string, source: CredentialSource): void {
    this.memoryStore.set(key, {
      key,
      value,
      createdAt: new Date(),
      updatedAt: new Date(),
      source
    });
  }
}

/**
 * Global credential manager instance
 */
let globalCredentialManager: CredentialManager | null = null;

/**
 * Get global credential manager instance
 *
 * @param options - Optional credential storage options
 * @returns Credential manager instance
 */
export function getCredentialManager(options?: CredentialStorageOptions): CredentialManager {
  if (!globalCredentialManager) {
    globalCredentialManager = new CredentialManager(options);
  }
  return globalCredentialManager;
}

/**
 * Convenience function to get a credential
 *
 * @param key - Credential key
 * @returns Credential value or null
 */
export function getCredential(key: string): string | null {
  return getCredentialManager().get(key);
}

/**
 * Convenience function to set a credential
 *
 * @param key - Credential key
 * @param value - Credential value
 * @returns True if stored successfully
 */
export function setCredential(key: string, value: string): boolean {
  return getCredentialManager().set(key, value);
}
