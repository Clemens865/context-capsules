/**
 * Deployment Type Definitions for Context Capsules
 *
 * This module defines all types related to capsule deployment across
 * different LLM platforms. It extends the core capsule types with
 * deployment-specific functionality.
 *
 * Type System Architecture:
 * - Strict typing: All fields properly typed, minimal 'any' usage
 * - Extensible: Easy to add new platforms and features
 * - Composable: Types build on each other logically
 * - Documented: Every type has clear purpose and usage
 */

/**
 * Supported deployment platforms
 *
 * Extensible enum-like type for platform identifiers
 */
export type DeploymentPlatform =
  | 'claude'      // Anthropic Claude (claude.ai)
  | 'gpt'         // OpenAI GPT (platform.openai.com)
  | 'ollama'      // Ollama (local deployment)
  | 'custom';     // Custom platform adapter

/**
 * Deployment status lifecycle
 *
 * Represents the current state of a capsule deployment
 */
export type DeploymentStatus =
  | 'pending'     // Deployment initiated but not complete
  | 'deploying'   // Currently being deployed
  | 'deployed'    // Successfully deployed and active
  | 'failed'      // Deployment failed
  | 'updating'    // Being updated
  | 'removing'    // Being removed
  | 'removed';    // Successfully removed

/**
 * Platform-agnostic deployment configuration
 *
 * Common configuration options that apply across all platforms.
 * Platform-specific options go in the 'platformConfig' field.
 */
export interface DeploymentConfig {
  /** Platform to deploy to */
  platform: DeploymentPlatform;

  /** Optional deployment name override */
  name?: string;

  /** Optional deployment description */
  description?: string;

  /** Tags for organization and filtering */
  tags?: string[];

  /** Whether to make deployment public (if platform supports) */
  public?: boolean;

  /** Deployment environment (dev, staging, production) */
  environment?: 'development' | 'staging' | 'production';

  /** Platform-specific configuration options */
  platformConfig?: Record<string, any>;

  /** Retry configuration for failed deployments */
  retry?: RetryConfig;

  /** Timeout in milliseconds */
  timeout?: number;

  /** Dry run mode - validate without deploying */
  dryRun?: boolean;
}

/**
 * Retry configuration for failed operations
 */
export interface RetryConfig {
  /** Maximum number of retry attempts */
  maxAttempts: number;

  /** Delay between retries in milliseconds */
  delayMs: number;

  /** Exponential backoff multiplier */
  backoffMultiplier?: number;

  /** Maximum delay cap in milliseconds */
  maxDelayMs?: number;
}

/**
 * Result of a deployment operation
 *
 * Returned by adapter.deploy() and related methods
 */
export interface DeploymentResult {
  /** Unique deployment identifier */
  id: string;

  /** Capsule that was deployed */
  capsuleId: string;

  /** Platform where it was deployed */
  platform: DeploymentPlatform;

  /** Current deployment status */
  status: DeploymentStatus;

  /** Platform-specific external identifier (skill ID, assistant ID, etc) */
  externalId?: string;

  /** When deployment was created */
  deployedAt: Date;

  /** When deployment was last updated */
  updatedAt?: Date;

  /** Platform-specific metadata */
  metadata?: PlatformDeploymentMetadata;

  /** Error message if deployment failed */
  error?: DeploymentError;

  /** Platform-specific access URL */
  url?: string;

  /** Deployment configuration used */
  config?: DeploymentConfig;
}

/**
 * Platform-specific deployment metadata
 *
 * Extended by platform adapters with their specific fields
 */
export interface PlatformDeploymentMetadata {
  /** Platform-specific version identifier */
  version?: string;

  /** Platform resource limits */
  limits?: ResourceLimits;

  /** Usage statistics */
  usage?: UsageStatistics;

  /** Additional platform-specific fields */
  [key: string]: any;
}

/**
 * Resource limits for deployments
 */
export interface ResourceLimits {
  /** Maximum context window size */
  maxContextTokens?: number;

  /** Maximum output tokens */
  maxOutputTokens?: number;

  /** Rate limit (requests per minute) */
  requestsPerMinute?: number;

  /** Maximum file size in bytes */
  maxFileSizeBytes?: number;
}

/**
 * Usage statistics for a deployment
 */
export interface UsageStatistics {
  /** Total number of requests */
  totalRequests?: number;

  /** Total tokens processed */
  totalTokens?: number;

  /** Average response time in milliseconds */
  avgResponseTimeMs?: number;

  /** Last accessed timestamp */
  lastAccessedAt?: Date;
}

/**
 * Result of an undeployment operation
 */
export interface UndeploymentResult {
  /** Deployment that was removed */
  id: string;

  /** Platform it was removed from */
  platform: DeploymentPlatform;

  /** Whether removal was successful */
  success: boolean;

  /** When it was removed */
  removedAt: Date;

  /** Error if removal failed */
  error?: DeploymentError;

  /** Additional cleanup details */
  metadata?: Record<string, any>;
}

/**
 * Result of a deployment test operation
 */
export interface TestResult {
  /** Whether the test passed */
  success: boolean;

  /** Test execution timestamp */
  testedAt: Date;

  /** Response time in milliseconds */
  responseTimeMs: number;

  /** Test prompt used */
  prompt?: string;

  /** Response received (if successful) */
  response?: string;

  /** Error details (if failed) */
  error?: DeploymentError;

  /** Platform health check details */
  healthCheck?: HealthCheckResult;
}

/**
 * Platform health check result
 */
export interface HealthCheckResult {
  /** Platform API status */
  apiStatus: 'operational' | 'degraded' | 'down';

  /** Authentication status */
  authStatus: 'valid' | 'invalid' | 'expired';

  /** Deployment accessibility */
  deploymentStatus: 'accessible' | 'inaccessible' | 'not_found';

  /** Additional checks */
  additionalChecks?: Record<string, boolean>;
}

/**
 * Deployment error details
 */
export interface DeploymentError {
  /** Error code (platform-specific or standard) */
  code: string;

  /** Human-readable error message */
  message: string;

  /** Error category */
  category: ErrorCategory;

  /** Suggested fix or next steps */
  suggestion?: string;

  /** Original error from platform */
  originalError?: any;

  /** Stack trace (in development) */
  stack?: string;
}

/**
 * Error categories for better error handling
 */
export type ErrorCategory =
  | 'authentication'  // Invalid credentials or auth token
  | 'authorization'   // Insufficient permissions
  | 'validation'      // Invalid input or configuration
  | 'network'         // Network connectivity issues
  | 'platform'        // Platform-specific error
  | 'quota'           // Rate limit or quota exceeded
  | 'not_found'       // Resource not found
  | 'conflict'        // Resource conflict (duplicate name, etc)
  | 'timeout'         // Operation timed out
  | 'unknown';        // Unknown error

/**
 * Adapter capabilities definition
 *
 * Describes what features an adapter supports
 */
export interface AdapterCapabilities {
  /** Supports deploying new capsules */
  deploy: boolean;

  /** Supports removing deployments */
  undeploy: boolean;

  /** Supports updating existing deployments */
  update: boolean;

  /** Supports testing deployments */
  test: boolean;

  /** Supports listing deployments */
  list: boolean;

  /** Supports public/private visibility */
  visibility: boolean;

  /** Supports versioning */
  versioning: boolean;

  /** Supports custom metadata */
  customMetadata: boolean;

  /** Supports streaming responses */
  streaming: boolean;

  /** Maximum capsule size in bytes */
  maxCapsuleSizeBytes?: number;

  /** Supported content types */
  supportedContentTypes?: string[];
}

/**
 * Platform metadata
 *
 * Information about the platform itself
 */
export interface PlatformMetadata {
  /** Platform name */
  name: string;

  /** Platform display name */
  displayName: string;

  /** Platform version or API version */
  version: string;

  /** Platform status */
  status: 'operational' | 'degraded' | 'maintenance' | 'down';

  /** Platform region/location */
  region?: string;

  /** Account/organization information */
  account?: AccountInfo;

  /** Platform capabilities */
  capabilities: AdapterCapabilities;

  /** Resource limits for this account */
  limits?: ResourceLimits;

  /** Current usage for this account */
  usage?: UsageStatistics;

  /** Platform-specific metadata */
  [key: string]: any;
}

/**
 * Account information for a platform
 */
export interface AccountInfo {
  /** Account ID */
  id: string;

  /** Account name or email */
  name: string;

  /** Account type or tier */
  tier?: string;

  /** Account status */
  status: 'active' | 'suspended' | 'trial' | 'inactive';

  /** Account creation date */
  createdAt?: Date;
}

/**
 * Deployment filter options
 *
 * Used for querying and filtering deployments
 */
export interface DeploymentFilter {
  /** Filter by capsule ID */
  capsuleId?: string;

  /** Filter by platform */
  platform?: DeploymentPlatform;

  /** Filter by status */
  status?: DeploymentStatus;

  /** Filter by environment */
  environment?: 'development' | 'staging' | 'production';

  /** Filter by tags (any match) */
  tags?: string[];

  /** Filter by deployment date range */
  deployedAfter?: Date;
  deployedBefore?: Date;

  /** Pagination */
  limit?: number;
  offset?: number;

  /** Sorting */
  sortBy?: 'deployedAt' | 'updatedAt' | 'name';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Batch deployment result
 *
 * Result of deploying multiple capsules at once
 */
export interface BatchDeploymentResult {
  /** Total number of deployments attempted */
  total: number;

  /** Number of successful deployments */
  successful: number;

  /** Number of failed deployments */
  failed: number;

  /** Individual deployment results */
  results: DeploymentResult[];

  /** Overall operation status */
  status: 'completed' | 'partial' | 'failed';

  /** Errors encountered */
  errors?: DeploymentError[];
}

/**
 * Deployment webhook configuration
 *
 * For platforms that support deployment webhooks
 */
export interface WebhookConfig {
  /** Webhook URL to call */
  url: string;

  /** Events to trigger webhook */
  events: WebhookEvent[];

  /** Authentication header */
  authHeader?: string;

  /** Custom headers */
  headers?: Record<string, string>;

  /** Webhook secret for signature verification */
  secret?: string;
}

/**
 * Webhook events
 */
export type WebhookEvent =
  | 'deployment.created'
  | 'deployment.updated'
  | 'deployment.failed'
  | 'deployment.removed'
  | 'deployment.accessed';

/**
 * Claude-specific deployment metadata
 */
export interface ClaudeDeploymentMetadata extends PlatformDeploymentMetadata {
  /** Claude skill ID */
  skillId: string;

  /** Claude project ID */
  projectId?: string;

  /** Skill visibility */
  visibility: 'private' | 'organization' | 'public';

  /** Model version */
  modelVersion?: string;
}

/**
 * GPT-specific deployment metadata
 */
export interface GPTDeploymentMetadata extends PlatformDeploymentMetadata {
  /** OpenAI assistant ID */
  assistantId: string;

  /** Model used */
  model: string;

  /** Tools enabled */
  tools?: string[];

  /** File IDs attached */
  fileIds?: string[];
}

/**
 * Ollama-specific deployment metadata
 */
export interface OllamaDeploymentMetadata extends PlatformDeploymentMetadata {
  /** Model name */
  modelName: string;

  /** Model file path */
  modelFile?: string;

  /** Ollama server URL */
  serverUrl: string;

  /** Model parameters */
  parameters?: Record<string, any>;
}
