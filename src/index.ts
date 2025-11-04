/**
 * Context Capsules - Main entry point
 */

// Export core types
export * from './types/capsule.js';

// Export errors
export * from './utils/errors/index.js';

// Export capsule components
export * from './capsule/index.js';

// Export storage
export { CapsuleStorage } from './storage/agentdb.js';

// Re-export main manager as default
export { CapsuleManager as default } from './capsule/manager/index.js';
