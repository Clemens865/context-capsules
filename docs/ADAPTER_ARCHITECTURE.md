# Context Capsules - Adapter System Architecture
## Sprint 2 Design Documentation

**Version:** 2.0.0
**Date:** November 4, 2024
**Status:** Design Complete - Implementation In Progress

---

## Executive Summary

This document describes the complete adapter system architecture for Context Capsules Sprint 2. The adapter system provides a unified interface for deploying capsules across multiple LLM platforms (Claude, GPT, Ollama) with support for credentials management, platform-specific configuration, and extensible deployment strategies.

### Key Design Goals

1. **Platform Agnostic**: Single interface works across all LLM platforms
2. **Type Safe**: Full TypeScript type definitions with strict checking
3. **Extensible**: Easy to add new platforms without modifying core code
4. **Secure**: Multi-layer credential management with encryption support
5. **Production Ready**: Comprehensive error handling, retry logic, validation

---

## Architecture Overview

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                     Context Capsules CLI                     │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────┐
│                   Adapter Registry                           │
│  - Auto-discovery                                            │
│  - Factory pattern                                           │
│  - Instance caching                                          │
└─────────────────────┬───────────────────────────────────────┘
                      │
          ┌───────────┴───────────┐
          ▼                       ▼
┌──────────────────┐    ┌──────────────────┐
│  BaseAdapter     │    │ Credential       │
│  Interface       │◄───│ Manager          │
└────────┬─────────┘    └──────────────────┘
         │
    ┌────┴────┬──────────────┬─────────────┐
    ▼         ▼              ▼             ▼
┌────────┐ ┌─────┐  ┌───────────┐  ┌──────────┐
│ Claude │ │ GPT │  │  Ollama   │  │ Custom   │
│Adapter │ │Adpt │  │  Adapter  │  │ Adapters │
└────────┘ └─────┘  └───────────┘  └──────────┘
```

---

## Core Files and Responsibilities

### 1. `/src/adapters/base.ts` - BaseAdapter Interface

**Purpose**: Defines the contract that all platform adapters must implement

**Key Interfaces**:

```typescript
export interface BaseAdapter {
  readonly name: string;              // Platform identifier
  readonly displayName: string;       // UI-friendly name
  readonly version: string;           // Adapter version
  readonly capabilities: AdapterCapabilities;

  // Core operations
  isConfigured(): Promise<boolean>;
  validateCredentials(): Promise<boolean>;
  deploy(capsule: Capsule): Promise<DeploymentResult>;
  undeploy(externalId: string): Promise<void>;
  test(externalId: string, testQuery: string): Promise<string>;
  getStatus(externalId: string): Promise<StatusInfo>;
  getPlatformMetadata(): Promise<PlatformMetadata>;
}
```

**Design Patterns Used**:
- **Template Method Pattern**: AbstractAdapter provides common functionality
- **Strategy Pattern**: Different adapters implement platform-specific strategies
- **Dependency Injection**: Configuration injected via constructor

**Key Features**:
- Abstract base class with retry logic and error handling
- Configuration validation helpers
- Common utility methods (sanitization, error parsing)
- Extensible for custom platforms

---

### 2. `/src/types/deployment.ts` - Type Definitions

**Purpose**: Complete type system for deployment operations

**Key Types**:

```typescript
// Platform identifiers
export type DeploymentPlatform = 'claude' | 'gpt' | 'ollama' | 'custom';

// Deployment lifecycle
export type DeploymentStatus =
  | 'pending' | 'deploying' | 'deployed'
  | 'failed' | 'updating' | 'removing' | 'removed';

// Core result types
export interface DeploymentResult {
  id: string;
  capsuleId: string;
  platform: DeploymentPlatform;
  status: DeploymentStatus;
  externalId?: string;
  deployedAt: Date;
  metadata?: PlatformDeploymentMetadata;
  error?: DeploymentError;
}

export interface AdapterCapabilities {
  deploy: boolean;
  undeploy: boolean;
  update: boolean;
  test: boolean;
  list: boolean;
  visibility: boolean;
  versioning: boolean;
  customMetadata: boolean;
  streaming: boolean;
  maxCapsuleSizeBytes?: number;
}
```

**Design Principles**:
- **Type Safety**: Strict typing, minimal 'any' usage
- **Extensibility**: Easy to add platform-specific metadata
- **Composability**: Types build on each other logically
- **Documentation**: Every type fully documented

**Error Categorization**:
```typescript
export type ErrorCategory =
  | 'authentication'  | 'authorization'
  | 'validation'      | 'network'
  | 'platform'        | 'quota'
  | 'not_found'       | 'conflict'
  | 'timeout'         | 'unknown';
```

---

### 3. `/src/adapters/registry.ts` - AdapterRegistry

**Purpose**: Centralized registry for managing deployment adapters

**Key Responsibilities**:
1. **Adapter Registration**: Register adapters with metadata
2. **Auto-Discovery**: Automatically discover and register built-in adapters
3. **Instance Management**: Cache and manage adapter instances
4. **Configuration Validation**: Ensure adapters are properly configured

**Core API**:

```typescript
export class AdapterRegistry {
  // Singleton pattern
  static getInstance(): AdapterRegistry;

  // Registration
  register(metadata: AdapterMetadata): void;
  unregister(name: string): boolean;

  // Instance management
  getAdapter(name: string, config?: Record<string, any>): BaseAdapter;
  hasAdapter(name: string): boolean;
  clearCache(): void;

  // Discovery
  discover(): void;
  getAdapterNames(): string[];
  getConfiguredAdapters(): string[];

  // Testing
  testAllAdapters(): Promise<Map<string, boolean>>;
}
```

**Usage Example**:

```typescript
// Get registry instance
const registry = AdapterRegistry.getInstance();

// Auto-discover adapters
registry.discover();

// Get adapter with config
const claudeAdapter = registry.getAdapter('claude', {
  apiKey: process.env.ANTHROPIC_API_KEY
});

// Deploy capsule
const result = await claudeAdapter.deploy(capsule);
```

**Design Patterns**:
- **Singleton Pattern**: Single registry instance
- **Factory Pattern**: Creates adapter instances
- **Registry Pattern**: Central adapter management
- **Service Locator**: Dependency injection via lookup

---

### 4. `/src/utils/credentials.ts` - Credential Management

**Purpose**: Secure credential storage and retrieval for adapters

**Security Architecture**:

```
Priority Order (High → Low):
1. Environment Variables    (Process env)
2. Config File              (~/.context-capsules/config.json)
3. System Keychain          (OS-specific, optional)
4. Encrypted Store          (Custom encryption)
```

**Core API**:

```typescript
export class CredentialManager {
  // Primary operations
  get(key: string): string | null;
  set(key: string, value: string, source?: CredentialSource): boolean;
  delete(key: string): boolean;
  list(): string[];

  // Validation
  validate(key: string, validator?: (value: string) => boolean):
    CredentialValidationResult;

  // Management
  clearCache(): void;
}

// Convenience functions
export function getCredential(key: string): string | null;
export function setCredential(key: string, value: string): boolean;
```

**Security Features**:

1. **Multi-Source Support**:
   - Environment variables (highest priority)
   - Config file (encrypted optional)
   - System keychain (OS integration)
   - Memory cache (runtime only)

2. **Encryption**:
   - Optional encryption for config file storage
   - Configurable encryption key
   - XOR-based encryption (upgrade to AES recommended)

3. **Validation**:
   - Check credential existence
   - Optional format validation
   - Source tracking

**Usage Example**:

```typescript
const credManager = new CredentialManager({
  useEnv: true,
  useConfigFile: true,
  encrypt: true
});

// Store credential
credManager.set('ANTHROPIC_API_KEY', 'sk-ant-...', 'config_file');

// Retrieve credential
const apiKey = credManager.get('ANTHROPIC_API_KEY');

// Validate credential
const validation = credManager.validate('ANTHROPIC_API_KEY', (key) => {
  return key.startsWith('sk-ant-');
});
```

---

## Deployment Flow

### Complete Deployment Sequence

```
1. CLI Command
   └─► capsule deploy <capsule-id> --platform claude

2. Adapter Registry
   ├─► Auto-discover adapters (if not done)
   ├─► Get adapter instance (with caching)
   └─► Validate configuration

3. Credential Manager
   ├─► Check environment variables
   ├─► Check config file
   ├─► Check keychain (if enabled)
   └─► Return credentials

4. Adapter Instance
   ├─► isConfigured() - Check required config
   ├─► validateCredentials() - Test API connection
   └─► deploy(capsule) - Perform deployment

5. Platform API
   ├─► Convert capsule format
   ├─► Upload to platform
   ├─► Validate deployment
   └─► Return platform ID

6. Store Result
   ├─► Save to AgentDB
   ├─► Update capsule metadata
   └─► Return to CLI

7. CLI Output
   └─► Display deployment confirmation
```

---

## Adapter Implementation Guide

### Creating a Custom Adapter

**Step 1**: Extend AbstractAdapter

```typescript
import { AbstractAdapter, AdapterConfig } from './base.js';
import { Capsule, DeploymentResult } from '../types/capsule.js';
import { AdapterCapabilities, PlatformMetadata } from '../types/deployment.js';

export class MyCustomAdapter extends AbstractAdapter {
  readonly name = 'mycustom';
  readonly displayName = 'My Custom Platform';
  readonly version = '1.0.0';
  readonly capabilities: AdapterCapabilities = {
    deploy: true,
    undeploy: true,
    update: true,
    test: true,
    list: true,
    visibility: false,
    versioning: false,
    customMetadata: true,
    streaming: false
  };

  constructor(config: AdapterConfig) {
    super(config);
    this.validateConfig(['apiKey', 'endpoint']);
  }

  async isConfigured(): Promise<boolean> {
    return !!(this.config.apiKey && this.config.endpoint);
  }

  async validateCredentials(): Promise<boolean> {
    // Test API connection
    try {
      await this.testConnection();
      return true;
    } catch {
      return false;
    }
  }

  async deploy(capsule: Capsule): Promise<DeploymentResult> {
    // Implementation
  }

  // ... implement other required methods
}
```

**Step 2**: Register Adapter

```typescript
import { getRegistry } from './adapters/registry.js';
import { MyCustomAdapter } from './adapters/mycustom.js';

const registry = getRegistry();

registry.register({
  name: 'mycustom',
  displayName: 'My Custom Platform',
  factory: (config) => new MyCustomAdapter(config),
  requiredConfig: ['apiKey', 'endpoint'],
  description: 'Deploys to My Custom Platform'
});
```

**Step 3**: Use Adapter

```typescript
const adapter = registry.getAdapter('mycustom', {
  apiKey: 'your-api-key',
  endpoint: 'https://api.mycustom.com'
});

const result = await adapter.deploy(capsule);
```

---

## Error Handling Strategy

### Error Categories

1. **Authentication Errors** (`401`, `403`)
   - **Behavior**: No retry, immediate failure
   - **Action**: Prompt user for valid credentials
   - **Examples**: Invalid API key, expired token

2. **Validation Errors** (`400`)
   - **Behavior**: No retry, immediate failure
   - **Action**: Fix capsule format or configuration
   - **Examples**: Invalid capsule structure, missing required fields

3. **Network Errors**
   - **Behavior**: Retry with exponential backoff
   - **Action**: Retry up to 3 times with delays: 1s, 2s, 4s
   - **Examples**: Connection timeout, DNS resolution failure

4. **Platform Errors** (`500`, `503`)
   - **Behavior**: Retry with exponential backoff
   - **Action**: Retry up to 3 times
   - **Examples**: Platform service degraded, internal server error

5. **Quota Errors** (`429`)
   - **Behavior**: Retry with longer delays
   - **Action**: Respect rate limit headers, backoff longer
   - **Examples**: Rate limit exceeded, quota exhausted

### Error Response Structure

```typescript
export interface DeploymentError {
  code: string;                    // Error code
  message: string;                 // Human-readable message
  category: ErrorCategory;         // Error category
  suggestion?: string;             // Fix suggestion
  originalError?: any;             // Original platform error
  stack?: string;                  // Stack trace (dev only)
}
```

---

## Configuration Management

### Configuration Hierarchy

```
1. Runtime Config (Highest Priority)
   - Passed directly to adapter methods
   - Example: adapter.deploy(capsule, { timeout: 60000 })

2. Environment Variables
   - CAPSULE_<PLATFORM>_<KEY>
   - Example: CAPSULE_CLAUDE_API_KEY

3. Config File
   - ~/.context-capsules/config.json
   - Supports encryption

4. Default Values (Lowest Priority)
   - Built into adapter implementations
```

### Config File Format

```json
{
  "credentials": {
    "ANTHROPIC_API_KEY": "enc:...",
    "OPENAI_API_KEY": "enc:...",
    "OLLAMA_SERVER_URL": "http://localhost:11434"
  },
  "adapters": {
    "claude": {
      "timeout": 30000,
      "retries": 3,
      "model": "claude-3-5-sonnet-20241022"
    },
    "gpt": {
      "timeout": 30000,
      "model": "gpt-4-turbo-preview"
    },
    "ollama": {
      "baseUrl": "http://localhost:11434",
      "model": "llama2",
      "contextWindow": 4096
    }
  }
}
```

---

## Testing Strategy

### Unit Tests

**Coverage Requirements**:
- Base adapter: 90%+ coverage
- Registry: 95%+ coverage
- Credential manager: 95%+ coverage
- Type definitions: 100% (compile-time)

**Test Categories**:

1. **Adapter Tests** (`tests/unit/adapters/`)
   ```typescript
   describe('ClaudeAdapter', () => {
     it('should validate credentials', async () => {
       const adapter = new ClaudeAdapter({ apiKey: 'test-key' });
       const valid = await adapter.isConfigured();
       expect(valid).toBe(true);
     });

     it('should deploy capsule', async () => {
       const result = await adapter.deploy(mockCapsule);
       expect(result.status).toBe('deployed');
       expect(result.externalId).toBeDefined();
     });
   });
   ```

2. **Registry Tests** (`tests/unit/adapters/registry.test.ts`)
   - Adapter registration
   - Auto-discovery
   - Instance caching
   - Error handling

3. **Credential Tests** (`tests/unit/utils/credentials.test.ts`)
   - Multi-source retrieval
   - Encryption/decryption
   - Validation
   - Source priority

### Integration Tests

**Test Scenarios**:

1. **End-to-End Deployment** (`tests/integration/deployment.test.ts`)
   - Create capsule
   - Deploy to platform
   - Test deployment
   - Undeploy

2. **Multi-Platform** (`tests/integration/multi-platform.test.ts`)
   - Deploy same capsule to multiple platforms
   - Verify consistency
   - Test platform-specific features

3. **Error Recovery** (`tests/integration/error-recovery.test.ts`)
   - Network failures
   - Invalid credentials
   - Platform errors
   - Retry logic

---

## Performance Considerations

### Optimization Strategies

1. **Instance Caching**
   - Cache adapter instances in registry
   - Avoid repeated initialization
   - Clear cache on config changes

2. **Credential Caching**
   - Cache credentials in memory
   - Reduce file system access
   - Respect security boundaries

3. **Lazy Loading**
   - Load adapters on-demand
   - Defer heavy initialization
   - Dynamic imports for optional adapters

4. **Connection Pooling**
   - Reuse HTTP connections
   - Configure keep-alive
   - Platform-specific optimizations

### Performance Metrics

**Target Metrics**:
- Adapter initialization: < 100ms
- Credential retrieval: < 10ms
- Registry lookup: < 5ms
- Deployment operation: < 5s (platform-dependent)

---

## Security Best Practices

### Credential Security

1. **Never Log Credentials**
   ```typescript
   // ❌ Bad
   console.log('API Key:', apiKey);

   // ✅ Good
   console.log('API Key:', apiKey ? '[REDACTED]' : '[NOT SET]');
   ```

2. **Secure Storage**
   - Use environment variables in production
   - Encrypt config files
   - Use system keychain when available
   - Never commit credentials to git

3. **Minimal Exposure**
   - Pass credentials only when needed
   - Clear memory after use (where applicable)
   - Use temporary credentials when possible

### Input Validation

1. **Capsule Validation**
   - Validate structure before deployment
   - Sanitize user input
   - Enforce size limits

2. **Configuration Validation**
   - Validate all config values
   - Use type checking
   - Provide clear error messages

---

## Migration Guide

### Updating Existing Adapters

The new architecture requires existing adapters (Claude, GPT, Ollama) to implement additional interface methods:

**Required Changes**:

1. Add readonly properties:
   ```typescript
   readonly displayName = 'Claude AI';
   readonly version = '1.0.0';
   readonly capabilities: AdapterCapabilities = { /* ... */ };
   ```

2. Add new methods:
   ```typescript
   async validateCredentials(): Promise<boolean> {
     // Test API connection
   }

   async getPlatformMetadata(): Promise<PlatformMetadata> {
     // Return platform info
   }
   ```

3. Update method signatures:
   ```typescript
   // Old
   isConfigured(): boolean

   // New
   async isConfigured(): Promise<boolean>
   ```

---

## Future Enhancements

### Planned Features (v2.1.0)

1. **Webhook Support**
   - Deployment status notifications
   - Platform event callbacks
   - Custom webhook handlers

2. **Batch Operations**
   - Deploy multiple capsules at once
   - Parallel deployment strategies
   - Progress tracking

3. **Platform-Specific Features**
   - Claude Projects integration
   - GPT Assistants API full support
   - Ollama model management

4. **Enhanced Credential Management**
   - Native keychain integration (macOS, Windows, Linux)
   - Credential rotation support
   - Multi-account management

5. **Monitoring & Analytics**
   - Deployment success metrics
   - Platform performance tracking
   - Cost estimation

### Long-Term Vision (v3.0.0)

1. **Plugin System**
   - Third-party adapter plugins
   - Custom deployment strategies
   - Community marketplace

2. **Cloud Backend**
   - Centralized deployment management
   - Team collaboration
   - Deployment history

3. **Advanced Features**
   - A/B testing deployments
   - Blue-green deployments
   - Rollback capabilities
   - Canary deployments

---

## Appendix

### File Structure

```
src/
├── adapters/
│   ├── base.ts              # BaseAdapter interface & AbstractAdapter
│   ├── registry.ts          # AdapterRegistry implementation
│   ├── claude.ts            # Claude platform adapter
│   ├── gpt.ts               # OpenAI GPT adapter
│   ├── ollama.ts            # Ollama local adapter
│   └── index.ts             # Public exports
├── types/
│   ├── capsule.ts           # Core capsule types
│   └── deployment.ts        # Deployment type system
└── utils/
    ├── credentials.ts       # Credential management
    ├── logger.ts            # Logging utilities
    └── errors/
        └── index.ts         # Error definitions

tests/
├── unit/
│   ├── adapters/
│   │   ├── base.test.ts
│   │   ├── registry.test.ts
│   │   ├── claude.test.ts
│   │   ├── gpt.test.ts
│   │   └── ollama.test.ts
│   └── utils/
│       └── credentials.test.ts
└── integration/
    ├── deployment.test.ts
    ├── multi-platform.test.ts
    └── error-recovery.test.ts
```

### Related Documentation

- [Context Capsules Specification](./SPECIFICATION.md)
- [CLI Usage Guide](./CLI_GUIDE.md)
- [API Reference](./API_REFERENCE.md)
- [Contributing Guide](../CONTRIBUTING.md)

---

## Changelog

### v2.0.0 (Current)
- ✅ Complete adapter system architecture
- ✅ BaseAdapter interface with full type safety
- ✅ AdapterRegistry with auto-discovery
- ✅ Comprehensive type definitions in deployment.ts
- ✅ Multi-source credential management
- ✅ Abstract base class with retry logic
- 🔄 Existing adapter updates in progress

### v1.0.0 (Previous)
- Basic adapter structure
- Simple credential management
- Initial Claude/GPT/Ollama support

---

**Document Version**: 1.0
**Last Updated**: November 4, 2024
**Author**: System Architecture Designer
**Review Status**: Architecture Complete, Implementation In Progress
