/**
 * Core type definitions for Context Capsules
 */

/**
 * Capsule metadata from YAML frontmatter
 */
export interface CapsuleMetadata {
  version: string;
  name: string;
  description: string;
  author?: string;
  created: Date;
  updated: Date;

  // Compatibility
  llms?: string[];
  min_context?: string;

  // Version Control
  capsule_version: string;
  parent_version?: string | null;

  // Optional: Data sources
  sources?: CapsuleSource[];

  // Additional metadata
  tags?: string[];
  category?: string;
  [key: string]: any;
}

/**
 * Data source configuration
 */
export interface CapsuleSource {
  type: 'archon' | 'rss' | 'api' | 'custom';
  kb_id?: string;
  url?: string;
  config?: Record<string, any>;
  last_sync?: Date;
  enabled?: boolean;
}

/**
 * Complete Capsule object
 */
export interface Capsule {
  id: string;
  name: string;
  description: string;
  content: string;  // Full markdown with frontmatter
  metadata: CapsuleMetadata;
  created_at: Date;
  updated_at: Date;
}

/**
 * Data for creating a new capsule
 */
export interface CapsuleData {
  name: string;
  description: string;
  content: string;
  metadata: CapsuleMetadata;
}

/**
 * Parsed capsule structure
 */
export interface ParsedCapsule {
  metadata: CapsuleMetadata;
  content: string;  // Markdown content without frontmatter
  raw: string;      // Original input
}

/**
 * Capsule version information
 */
export interface CapsuleVersion {
  id: string;
  capsule_id: string;
  version: string;
  message: string;
  diff: CapsuleDiff;
  content_snapshot: string;
  created_at: Date;
  parent_version?: string | null;
}

/**
 * Diff between capsule versions
 */
export interface CapsuleDiff {
  metadata?: {
    added?: Record<string, any>;
    removed?: Record<string, any>;
    modified?: Record<string, any>;
  };
  content?: {
    added: string[];
    removed: string[];
    modified: string[];
  };
}

/**
 * Deployment information
 */
export interface CapsuleDeployment {
  id: string;
  capsule_id: string;
  platform: 'claude' | 'gpt' | 'ollama' | 'custom';
  external_id?: string;
  status: 'deployed' | 'failed' | 'removed';
  deployed_at: Date;
  metadata?: Record<string, any>;
}

/**
 * Capsule query filters
 */
export interface CapsuleFilter {
  name?: string;
  author?: string;
  tags?: string[];
  llms?: string[];
  search?: string;
  limit?: number;
  offset?: number;
}

/**
 * Result of a deployment operation
 */
export interface DeploymentResult {
  platform: string;
  skillId?: string;
  status: 'deployed' | 'failed';
  deployedAt: Date;
  error?: string;
  metadata?: Record<string, any>;
}
