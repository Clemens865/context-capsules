# Context Capsules Sprint 1 Architecture
**Version:** 1.0
**Date:** October 31, 2025
**Sprint:** 1 (Core Engine)
**Architect:** System Architecture Designer
**Status:** Design Complete

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Module Structure](#module-structure)
3. [Data Models](#data-models)
4. [Interface Contracts](#interface-contracts)
5. [Component Interactions](#component-interactions)
6. [Error Handling](#error-handling)
7. [Extensibility Points](#extensibility-points)
8. [Data Flow](#data-flow)
9. [Architecture Decision Records](#architecture-decision-records)

---

## Executive Summary

This document specifies the complete architecture for Context Capsules Sprint 1, focusing on the core capsule management system. The design emphasizes:

- **Modularity**: Clear separation of concerns with well-defined interfaces
- **Type Safety**: Full TypeScript coverage with Zod validation
- **Testability**: Dependency injection and mockable interfaces
- **Extensibility**: Plugin architecture for future enhancements
- **Performance**: Efficient SQLite storage with AgentDB

### Key Architectural Principles

1. **Single Responsibility**: Each module has one clear purpose
2. **Dependency Inversion**: Depend on abstractions, not implementations
3. **Interface Segregation**: Focused, minimal interfaces
4. **Open/Closed**: Open for extension, closed for modification

---

## Module Structure

### Directory Organization

```
src/
├── capsule/                    # Core capsule management
│   ├── manager.ts             # CapsuleManager (orchestration)
│   ├── parser.ts              # YAML + Markdown parsing
│   ├── validator.ts           # Schema validation
│   └── index.ts               # Public API exports
│
├── storage/                    # Persistence layer
│   ├── agentdb-storage.ts     # AgentDB implementation
│   ├── storage-interface.ts   # Storage abstraction
│   ├── migrations.ts          # Database schema migrations
│   └── index.ts               # Public API exports
│
├── cli/                        # Command-line interface
│   ├── commands/              # Command implementations
│   │   ├── create.ts          # capsule create
│   │   ├── list.ts            # capsule list
│   │   ├── info.ts            # capsule info
│   │   └── index.ts           # Command registry
│   ├── formatters/            # Output formatting
│   │   ├── table.ts           # Table formatter
│   │   ├── json.ts            # JSON formatter
│   │   └── index.ts           # Formatter exports
│   ├── index.ts               # CLI entry point
│   └── config.ts              # CLI configuration
│
├── types/                      # TypeScript types & schemas
│   ├── capsule.ts             # Capsule types
│   ├── storage.ts             # Storage types
│   ├── errors.ts              # Error types
│   └── index.ts               # Type exports
│
├── utils/                      # Shared utilities
│   ├── logger.ts              # Logging utility
│   ├── validator.ts           # Generic validation helpers
│   ├── file.ts                # File system utilities
│   └── index.ts               # Utility exports
│
└── index.ts                    # Main entry point

tests/
├── unit/                       # Unit tests (mirror src/)
│   ├── capsule/
│   ├── storage/
│   ├── cli/
│   └── utils/
│
├── integration/                # Integration tests
│   ├── capsule-lifecycle.test.ts
│   ├── storage-integration.test.ts
│   └── cli-workflow.test.ts
│
├── fixtures/                   # Test data
│   ├── valid-capsule.md
│   ├── invalid-capsule.md
│   └── sample-capsules/
│
└── helpers/                    # Test utilities
    ├── mock-storage.ts
    ├── test-data.ts
    └── assertions.ts
```

---

## Data Models

### Core Types

```typescript
// src/types/capsule.ts

import { z } from 'zod';

/**
 * Capsule Metadata Schema
 * Parsed from YAML frontmatter
 */
export const CapsuleMetadataSchema = z.object({
  version: z.string().default('1.0'),
  name: z.string().min(1).max(100),
  description: z.string().max(500),
  author: z.string().email().optional(),
  created: z.string().datetime().optional(),
  updated: z.string().datetime().optional(),

  // Compatibility
  llms: z.array(z.string()).default(['claude-3', 'gpt-4', 'llama-3']),
  min_context: z.string().default('32k'),

  // Version control
  capsule_version: z.string().default('1.0.0'),
  parent_version: z.string().nullable().optional(),

  // Optional: Data sources (Phase 2)
  sources: z.array(z.object({
    type: z.enum(['archon', 'rss', 'api']),
    config: z.record(z.any()),
    last_sync: z.string().datetime().optional(),
    enabled: z.boolean().default(true)
  })).optional(),

  // Tags for organization
  tags: z.array(z.string()).default([]),

  // Custom metadata
  custom: z.record(z.any()).optional()
});

export type CapsuleMetadata = z.infer<typeof CapsuleMetadataSchema>;

/**
 * Capsule Content
 * Full markdown content after frontmatter
 */
export interface CapsuleContent {
  raw: string;              // Original markdown
  html?: string;            // Rendered HTML (future)
  sections?: Section[];     // Parsed sections (future)
}

export interface Section {
  title: string;
  level: number;
  content: string;
  subsections?: Section[];
}

/**
 * Complete Capsule
 * Internal representation
 */
export interface Capsule {
  id: string;
  metadata: CapsuleMetadata;
  content: CapsuleContent;

  // Computed fields
  created_at: Date;
  updated_at: Date;

  // Storage metadata
  storage_version: number;
  checksum: string;
}

/**
 * Capsule Creation Input
 */
export interface CreateCapsuleInput {
  file_path?: string;       // Path to markdown file
  content?: string;         // Direct markdown content
  name?: string;            // Override name from frontmatter
  description?: string;     // Override description
}

/**
 * Capsule Update Input
 */
export interface UpdateCapsuleInput {
  metadata?: Partial<CapsuleMetadata>;
  content?: string;
}

/**
 * Capsule Query Options
 */
export interface CapsuleQueryOptions {
  filter?: string;          // Name pattern (glob)
  tags?: string[];          // Filter by tags
  limit?: number;           // Max results
  offset?: number;          // Pagination offset
  sort_by?: 'name' | 'created' | 'updated';
  sort_order?: 'asc' | 'desc';
}

/**
 * Capsule List Item
 * Lightweight representation for listings
 */
export interface CapsuleListItem {
  id: string;
  name: string;
  description: string;
  created_at: Date;
  updated_at: Date;
  tags: string[];
  version: string;
}
```

### Storage Types

```typescript
// src/types/storage.ts

/**
 * Storage Provider Interface
 * Abstraction over AgentDB or other storage backends
 */
export interface StorageProvider {
  /**
   * Initialize storage (create tables, indexes)
   */
  initialize(): Promise<void>;

  /**
   * Create a new capsule
   */
  create(capsule: Capsule): Promise<Capsule>;

  /**
   * Retrieve capsule by ID
   */
  get(id: string): Promise<Capsule | null>;

  /**
   * Update existing capsule
   */
  update(id: string, updates: UpdateCapsuleInput): Promise<Capsule>;

  /**
   * Delete capsule
   */
  delete(id: string): Promise<void>;

  /**
   * List capsules with optional filtering
   */
  list(options?: CapsuleQueryOptions): Promise<CapsuleListItem[]>;

  /**
   * Check if capsule exists
   */
  exists(id: string): Promise<boolean>;

  /**
   * Close storage connection
   */
  close(): Promise<void>;
}

/**
 * Database Schema Definitions
 */
export interface CapsuleRow {
  id: string;
  name: string;
  description: string;
  content: string;          // Full markdown with frontmatter
  metadata: string;         // JSON serialized metadata
  created_at: string;       // ISO timestamp
  updated_at: string;       // ISO timestamp
  storage_version: number;
  checksum: string;
}

/**
 * Transaction Context
 */
export interface TransactionContext {
  commit(): Promise<void>;
  rollback(): Promise<void>;
}
```

### Error Types

```typescript
// src/types/errors.ts

/**
 * Base Error for Context Capsules
 */
export class CapsuleError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Record<string, any>
  ) {
    super(message);
    this.name = 'CapsuleError';
    Object.setPrototypeOf(this, CapsuleError.prototype);
  }
}

/**
 * Validation Errors
 */
export class ValidationError extends CapsuleError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class SchemaValidationError extends ValidationError {
  constructor(message: string, public readonly zodError: z.ZodError) {
    super(message, {
      issues: zodError.issues
    });
    this.name = 'SchemaValidationError';
  }
}

/**
 * Parsing Errors
 */
export class ParsingError extends CapsuleError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'PARSING_ERROR', details);
    this.name = 'ParsingError';
  }
}

/**
 * Storage Errors
 */
export class StorageError extends CapsuleError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'STORAGE_ERROR', details);
    this.name = 'StorageError';
  }
}

export class NotFoundError extends StorageError {
  constructor(resourceType: string, identifier: string) {
    super(
      `${resourceType} not found: ${identifier}`,
      { resourceType, identifier }
    );
    this.name = 'NotFoundError';
  }
}

export class DuplicateError extends StorageError {
  constructor(resourceType: string, identifier: string) {
    super(
      `${resourceType} already exists: ${identifier}`,
      { resourceType, identifier }
    );
    this.name = 'DuplicateError';
  }
}

/**
 * CLI Errors
 */
export class CLIError extends CapsuleError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'CLI_ERROR', details);
    this.name = 'CLIError';
  }
}
```

---

## Interface Contracts

### Capsule Manager Interface

```typescript
// src/capsule/manager.ts

export interface ICapsuleManager {
  /**
   * Create a new capsule from markdown file or content
   * @throws ValidationError if capsule is invalid
   * @throws StorageError if storage fails
   */
  create(input: CreateCapsuleInput): Promise<Capsule>;

  /**
   * Retrieve a capsule by ID or name
   * @throws NotFoundError if capsule doesn't exist
   */
  get(identifier: string): Promise<Capsule>;

  /**
   * Update an existing capsule
   * @throws NotFoundError if capsule doesn't exist
   * @throws ValidationError if updates are invalid
   */
  update(id: string, updates: UpdateCapsuleInput): Promise<Capsule>;

  /**
   * Delete a capsule
   * @throws NotFoundError if capsule doesn't exist
   */
  delete(id: string): Promise<void>;

  /**
   * List all capsules with optional filtering
   */
  list(options?: CapsuleQueryOptions): Promise<CapsuleListItem[]>;

  /**
   * Check if capsule exists
   */
  exists(identifier: string): Promise<boolean>;
}
```

### Parser Interface

```typescript
// src/capsule/parser.ts

export interface ParsedCapsule {
  metadata: CapsuleMetadata;
  content: CapsuleContent;
  raw: string;
}

export interface ICapsuleParser {
  /**
   * Parse markdown file with YAML frontmatter
   * @throws ParsingError if file cannot be parsed
   */
  parseFile(filePath: string): Promise<ParsedCapsule>;

  /**
   * Parse markdown string with YAML frontmatter
   * @throws ParsingError if content cannot be parsed
   */
  parseString(content: string): Promise<ParsedCapsule>;

  /**
   * Serialize capsule to markdown format
   */
  serialize(capsule: Capsule): string;
}
```

### Validator Interface

```typescript
// src/capsule/validator.ts

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
}

export interface ICapsuleValidator {
  /**
   * Validate capsule metadata against schema
   * @throws SchemaValidationError if metadata is invalid
   */
  validateMetadata(metadata: unknown): CapsuleMetadata;

  /**
   * Validate complete capsule
   * @returns ValidationResult with any errors/warnings
   */
  validate(capsule: ParsedCapsule): ValidationResult;

  /**
   * Validate Skills format compatibility
   */
  validateSkillsCompatibility(capsule: ParsedCapsule): ValidationResult;
}
```

---

## Component Interactions

### Capsule Creation Flow

```
User Input (markdown file)
    ↓
CLI: create command
    ↓
CapsuleManager.create()
    ↓
┌─────────────────────────────────────┐
│ 1. Parser.parseFile()                │
│    - Read file                       │
│    - Extract YAML frontmatter        │
│    - Parse markdown content          │
└────────────┬────────────────────────┘
    ↓
┌─────────────────────────────────────┐
│ 2. Validator.validate()              │
│    - Check metadata schema           │
│    - Validate required fields        │
│    - Check Skills compatibility      │
└────────────┬────────────────────────┘
    ↓
┌─────────────────────────────────────┐
│ 3. Generate capsule ID & timestamps  │
│    - UUID for id                     │
│    - Current timestamp               │
│    - Compute checksum                │
└────────────┬────────────────────────┘
    ↓
┌─────────────────────────────────────┐
│ 4. Storage.create()                  │
│    - Serialize to database format    │
│    - Insert into SQLite              │
│    - Return persisted capsule        │
└────────────┬────────────────────────┘
    ↓
CLI: Format output
    ↓
User sees success message with capsule ID
```

### Capsule Retrieval Flow

```
User Request (capsule ID/name)
    ↓
CLI: info command
    ↓
CapsuleManager.get()
    ↓
┌─────────────────────────────────────┐
│ 1. Resolve identifier                │
│    - If UUID: direct lookup          │
│    - If name: query by name          │
└────────────┬────────────────────────┘
    ↓
┌─────────────────────────────────────┐
│ 2. Storage.get()                     │
│    - Query database                  │
│    - Deserialize row to Capsule      │
└────────────┬────────────────────────┘
    ↓
┌─────────────────────────────────────┐
│ 3. Verify checksum                   │
│    - Detect corruption               │
│    - Throw if invalid                │
└────────────┬────────────────────────┘
    ↓
CLI: Format capsule details
    ↓
User sees capsule information
```

### Dependency Graph

```
┌────────────────────┐
│   CLI Commands     │
│  (Presentation)    │
└─────────┬──────────┘
          ↓
┌────────────────────┐
│  CapsuleManager    │
│  (Orchestration)   │
└─────┬──────┬───────┘
      ↓      ↓
┌─────────┐  ┌─────────────┐
│ Parser  │  │  Validator  │
│         │  │             │
└─────────┘  └─────────────┘
      ↓              ↓
┌──────────────────────────┐
│   Storage Provider       │
│   (AgentDB)              │
└──────────────────────────┘
```

---

## Error Handling

### Error Handling Strategy

1. **Validation Errors**: Caught and displayed with helpful messages
2. **Storage Errors**: Retried once, then fail with context
3. **Parsing Errors**: Show line numbers and specific issues
4. **CLI Errors**: User-friendly messages with suggestions

### Error Flow Example

```typescript
// src/capsule/manager.ts

export class CapsuleManager implements ICapsuleManager {
  async create(input: CreateCapsuleInput): Promise<Capsule> {
    try {
      // 1. Parse input
      const parsed = await this.parser.parseFile(input.file_path!);

      // 2. Validate
      const validationResult = this.validator.validate(parsed);
      if (!validationResult.valid) {
        throw new ValidationError(
          'Capsule validation failed',
          {
            errors: validationResult.errors,
            warnings: validationResult.warnings
          }
        );
      }

      // 3. Create capsule object
      const capsule: Capsule = {
        id: uuid(),
        metadata: parsed.metadata,
        content: parsed.content,
        created_at: new Date(),
        updated_at: new Date(),
        storage_version: 1,
        checksum: this.computeChecksum(parsed.raw)
      };

      // 4. Persist
      try {
        return await this.storage.create(capsule);
      } catch (error) {
        if (error instanceof DuplicateError) {
          throw new DuplicateError(
            'Capsule',
            capsule.metadata.name
          );
        }
        throw new StorageError(
          'Failed to save capsule',
          { originalError: error }
        );
      }

    } catch (error) {
      // Re-throw known errors
      if (error instanceof CapsuleError) {
        throw error;
      }

      // Wrap unknown errors
      throw new CapsuleError(
        'Failed to create capsule',
        'UNKNOWN_ERROR',
        { originalError: error }
      );
    }
  }
}
```

### CLI Error Display

```typescript
// src/cli/commands/create.ts

try {
  const capsule = await capsuleManager.create({
    file_path: filePath,
    name: options.name
  });

  console.log(chalk.green('✓ Capsule created successfully!'));
  console.log(`ID: ${capsule.id}`);
  console.log(`Name: ${capsule.metadata.name}`);

} catch (error) {
  if (error instanceof ValidationError) {
    console.error(chalk.red('✗ Validation failed:'));

    if (error.details?.issues) {
      for (const issue of error.details.issues) {
        console.error(chalk.yellow(`  - ${issue.path.join('.')}: ${issue.message}`));
      }
    }

    process.exit(1);
  }

  if (error instanceof ParsingError) {
    console.error(chalk.red('✗ Failed to parse capsule:'));
    console.error(error.message);

    if (error.details?.line) {
      console.error(chalk.gray(`  Line ${error.details.line}`));
    }

    process.exit(1);
  }

  if (error instanceof DuplicateError) {
    console.error(chalk.red('✗ Capsule with this name already exists'));
    console.error(chalk.gray('  Use --force to overwrite'));
    process.exit(1);
  }

  // Unknown error
  console.error(chalk.red('✗ An unexpected error occurred:'));
  console.error(error);
  process.exit(1);
}
```

---

## Extensibility Points

### 1. Storage Provider Plugin

Future support for different storage backends:

```typescript
// src/storage/storage-interface.ts

export interface StorageProviderFactory {
  create(config: StorageConfig): Promise<StorageProvider>;
}

// Register custom storage
storageRegistry.register('custom', new CustomStorageFactory());
```

### 2. Parser Plugin

Future support for different input formats:

```typescript
// src/capsule/parser.ts

export interface ParserPlugin {
  name: string;
  extensions: string[];
  parse(content: string): Promise<ParsedCapsule>;
}

// Register custom parser
parserRegistry.register(new JSONParserPlugin());
```

### 3. Validator Plugin

Future custom validation rules:

```typescript
// src/capsule/validator.ts

export interface ValidationRule {
  name: string;
  validate(capsule: ParsedCapsule): ValidationResult;
}

// Register custom rule
validator.addRule(new CustomValidationRule());
```

### 4. CLI Command Plugin

Future custom commands:

```typescript
// src/cli/commands/index.ts

export interface CommandPlugin {
  name: string;
  description: string;
  execute(args: CommandArgs): Promise<void>;
}

// Register custom command
commandRegistry.register(new CustomCommand());
```

---

## Data Flow

### High-Level Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                         User Layer                          │
│  - File system (markdown files)                             │
│  - Terminal (CLI commands)                                   │
└────────────────────────────┬────────────────────────────────┘
                             ↓
┌─────────────────────────────────────────────────────────────┐
│                      Application Layer                       │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │ CLI Commands │ →  │   Manager    │ ←  │  Validator   │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
│                             ↓                                │
│                       ┌──────────────┐                       │
│                       │    Parser    │                       │
│                       └──────────────┘                       │
└────────────────────────────┬────────────────────────────────┘
                             ↓
┌─────────────────────────────────────────────────────────────┐
│                      Storage Layer                           │
│  ┌──────────────────────────────────────────────────────┐   │
│  │            AgentDB (SQLite)                          │   │
│  │  - capsules table                                    │   │
│  │  - versions table (future)                           │   │
│  │  - deployments table (future)                        │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Detailed Create Operation

```
┌──────────────┐
│  User input  │
│  markdown    │
└──────┬───────┘
       │
       ↓
┌──────────────────────────┐
│  CLI: capsule create     │
│  - Parse args            │
│  - Validate file exists  │
└──────┬───────────────────┘
       │
       ↓
┌──────────────────────────┐
│  Manager.create()        │
│  - Orchestrate process   │
└──────┬───────────────────┘
       │
       ├─→ [Parser] Read & parse file
       │   ├─ Read file content
       │   ├─ Extract YAML frontmatter
       │   ├─ Parse metadata
       │   └─ Extract markdown content
       │
       ├─→ [Validator] Validate
       │   ├─ Check metadata schema
       │   ├─ Validate required fields
       │   ├─ Check type constraints
       │   └─ Verify Skills compatibility
       │
       ├─→ [Manager] Build capsule
       │   ├─ Generate UUID
       │   ├─ Set timestamps
       │   ├─ Compute checksum
       │   └─ Assemble Capsule object
       │
       └─→ [Storage] Persist
           ├─ Serialize to database format
           ├─ Execute SQL INSERT
           ├─ Verify insertion
           └─ Return persisted capsule

       ↓
┌──────────────────────────┐
│  CLI: Format output      │
│  - Success message       │
│  - Capsule details       │
└──────────────────────────┘
```

---

## Architecture Decision Records

### ADR-001: Use AgentDB for Storage

**Status**: Accepted

**Context**:
Need persistent storage for capsules. Options considered:
1. Plain SQLite
2. AgentDB (Agentic Flow)
3. External database (PostgreSQL)

**Decision**:
Use AgentDB for storage layer.

**Rationale**:
- Already part of Agentic Flow stack
- Provides SQLite with enhanced features
- Built-in indexing and optimization
- Proven in production
- Reduces external dependencies
- Local-first approach aligns with product goals

**Consequences**:
- Positive: Leverage existing infrastructure
- Positive: Better integration with Agentic Flow
- Negative: Dependency on Agentic Flow ecosystem
- Mitigation: Abstract via StorageProvider interface

---

### ADR-002: YAML Frontmatter Format

**Status**: Accepted

**Context**:
Need standardized format for capsule metadata. Options:
1. YAML frontmatter (like Jekyll)
2. JSON header
3. TOML frontmatter
4. Separate metadata file

**Decision**:
Use YAML frontmatter (Jekyll-style).

**Rationale**:
- Compatible with Anthropic Skills format
- Human-readable and editable
- Well-supported by tools (gray-matter library)
- Familiar to developers (GitHub, Jekyll, Hugo)
- Separates metadata from content cleanly

**Consequences**:
- Positive: Skills format compatibility
- Positive: Developer familiarity
- Positive: Tool ecosystem support
- Negative: YAML parsing complexity
- Mitigation: Use proven library (gray-matter)

---

### ADR-003: Zod for Schema Validation

**Status**: Accepted

**Context**:
Need runtime validation with TypeScript type inference. Options:
1. Zod
2. Joi
3. Yup
4. Manual validation

**Decision**:
Use Zod for schema validation.

**Rationale**:
- TypeScript-first design
- Automatic type inference
- Excellent error messages
- Small bundle size
- Modern, actively maintained

**Consequences**:
- Positive: Type safety + runtime validation
- Positive: Single source of truth (schema)
- Positive: Great developer experience
- Negative: Learning curve for team
- Mitigation: Provide examples and documentation

---

### ADR-004: Commander.js for CLI

**Status**: Accepted

**Context**:
Need CLI framework for building commands. Options:
1. Commander.js
2. Yargs
3. Oclif
4. Minimal custom solution

**Decision**:
Use Commander.js.

**Rationale**:
- Simple and lightweight
- Excellent documentation
- Wide adoption (industry standard)
- Minimal boilerplate
- Easy to test

**Consequences**:
- Positive: Fast development
- Positive: Developer familiarity
- Positive: Good examples available
- Negative: Less feature-rich than Oclif
- Acceptable: We don't need advanced features yet

---

### ADR-005: Dependency Injection Pattern

**Status**: Accepted

**Context**:
Need testable, loosely coupled components. Options:
1. Manual dependency injection
2. InversifyJS (DI container)
3. TSyringe
4. Hardcoded dependencies

**Decision**:
Use manual dependency injection via constructors.

**Rationale**:
- Simple and explicit
- No additional dependencies
- Easy to understand and debug
- Sufficient for current scope
- Can add DI container later if needed

**Consequences**:
- Positive: Full control and transparency
- Positive: Easy to test with mocks
- Positive: No framework lock-in
- Negative: More boilerplate
- Acceptable: Sprint 1 has limited components

---

### ADR-006: Error Hierarchy Design

**Status**: Accepted

**Context**:
Need consistent error handling across codebase. Options:
1. Plain Error objects
2. Custom error classes
3. Error codes (strings)
4. Result type (discriminated unions)

**Decision**:
Use custom error class hierarchy extending Error.

**Rationale**:
- Type-safe error handling
- Rich error context (code, details)
- Stack traces preserved
- Easy to extend
- Clear error categorization

**Consequences**:
- Positive: Better debugging experience
- Positive: Structured error handling
- Positive: User-friendly error messages
- Negative: More upfront design
- Acceptable: Better long-term maintainability

---

### ADR-007: UUID for Capsule IDs

**Status**: Accepted

**Context**:
Need unique identifiers for capsules. Options:
1. UUID v4 (random)
2. ULID (sortable, timestamped)
3. Auto-increment integers
4. Slugified names

**Decision**:
Use UUID v4 for capsule IDs.

**Rationale**:
- Globally unique (no collisions)
- No central coordination needed
- Standard format
- Library support
- Future-proof for distributed systems

**Consequences**:
- Positive: True uniqueness guarantee
- Positive: Merge-friendly (no ID conflicts)
- Negative: Not human-readable
- Mitigation: Also support lookup by name

---

### ADR-008: Checksum for Data Integrity

**Status**: Accepted

**Context**:
Need to detect data corruption. Options:
1. SHA-256 hash
2. MD5 hash
3. CRC32
4. No checksum

**Decision**:
Use SHA-256 for content checksums.

**Rationale**:
- Strong cryptographic properties
- Standard Node.js support
- Collision-resistant
- Future-proof

**Consequences**:
- Positive: Detect corruption
- Positive: Verify content integrity
- Negative: Slight performance overhead
- Acceptable: Computed once at creation

---

## Implementation Guidelines

### Module Development Order

**Phase 1: Foundation** (Days 1-2)
1. Type definitions (`src/types/`)
2. Error classes (`src/types/errors.ts`)
3. Storage interface (`src/storage/storage-interface.ts`)

**Phase 2: Core Logic** (Days 3-5)
1. Parser implementation (`src/capsule/parser.ts`)
2. Validator implementation (`src/capsule/validator.ts`)
3. Storage implementation (`src/storage/agentdb-storage.ts`)
4. Manager implementation (`src/capsule/manager.ts`)

**Phase 3: Interface** (Days 6-7)
1. CLI commands (`src/cli/commands/`)
2. Formatters (`src/cli/formatters/`)
3. CLI entry point (`src/cli/index.ts`)

**Phase 4: Testing & Polish** (Days 8-10)
1. Unit tests
2. Integration tests
3. Documentation
4. Bug fixes

### Code Quality Standards

- **Type Coverage**: 100% TypeScript, no `any` types
- **Test Coverage**: >80% line coverage
- **Documentation**: JSDoc for all public APIs
- **Linting**: ESLint + Prettier (strict mode)
- **Commit Style**: Conventional Commits

### Testing Strategy

```typescript
// Unit test example
describe('CapsuleParser', () => {
  describe('parseString', () => {
    it('should parse valid YAML frontmatter', async () => {
      const input = `---
name: test-capsule
description: Test
---
# Content`;

      const parser = new CapsuleParser();
      const result = await parser.parseString(input);

      expect(result.metadata.name).toBe('test-capsule');
      expect(result.content.raw).toContain('# Content');
    });

    it('should throw ParsingError for invalid YAML', async () => {
      const input = `---
name: [invalid yaml
---`;

      const parser = new CapsuleParser();
      await expect(parser.parseString(input))
        .rejects.toThrow(ParsingError);
    });
  });
});
```

---

## Next Steps

### Immediate Actions

1. **Review & Approve Architecture** (1 hour)
   - Architect reviews this document
   - Team feedback session
   - Final approval

2. **Create Type Definitions** (2 hours)
   - Implement all TypeScript types
   - Add Zod schemas
   - Write type tests

3. **Begin Implementation** (Week 3)
   - Follow module development order
   - Daily progress tracking
   - Code reviews

### Coordination Points

- **Daily**: Agent sync via memory updates
- **Mid-sprint**: Architecture review
- **End-sprint**: Architecture retrospective

---

**Document Owner**: System Architecture Designer
**Last Updated**: October 31, 2025
**Status**: Ready for Implementation
**Next Review**: Mid-Sprint 1 (November 13, 2025)

---

*This architecture is a living document. Updates will be made as implementation progresses and new requirements emerge.*
