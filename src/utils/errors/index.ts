/**
 * Custom error types for Context Capsules
 */

/**
 * Base error class for all capsule-related errors
 */
export class CapsuleError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: any
  ) {
    super(message);
    this.name = 'CapsuleError';
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Validation error when capsule schema is invalid
 */
export class ValidationError extends CapsuleError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

/**
 * Parsing error when YAML or Markdown cannot be parsed
 */
export class ParsingError extends CapsuleError {
  constructor(message: string, details?: any) {
    super(message, 'PARSING_ERROR', details);
    this.name = 'ParsingError';
  }
}

/**
 * Storage error when database operations fail
 */
export class StorageError extends CapsuleError {
  constructor(message: string, details?: any) {
    super(message, 'STORAGE_ERROR', details);
    this.name = 'StorageError';
  }
}

/**
 * Not found error when capsule doesn't exist
 */
export class NotFoundError extends CapsuleError {
  constructor(message: string, details?: any) {
    super(message, 'NOT_FOUND', details);
    this.name = 'NotFoundError';
  }
}

/**
 * Deployment error when deploying to LLM platform fails
 */
export class DeploymentError extends CapsuleError {
  constructor(message: string, platform: string, details?: any) {
    super(message, 'DEPLOYMENT_ERROR', { platform, ...details });
    this.name = 'DeploymentError';
  }
}

/**
 * Conflict error when duplicate capsule name exists
 */
export class ConflictError extends CapsuleError {
  constructor(message: string, details?: any) {
    super(message, 'CONFLICT', details);
    this.name = 'ConflictError';
  }
}
