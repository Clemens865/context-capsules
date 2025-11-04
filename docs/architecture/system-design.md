# Context Capsules - System Architecture
**Version:** 1.0
**Date:** October 31, 2025
**Status:** Design Phase

---

## Overview

Context Capsules is a CLI-first expertise packaging system that creates portable, cross-platform knowledge containers deployable to any LLM.

**Core Principle:** Build on proven infrastructure (Agentic Flow) rather than reinventing.

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Context Capsules CLI                     │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Create     │  │   Deploy     │  │   Version    │      │
│  │   Command    │  │   Command    │  │   Command    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└────────────┬────────────────┬────────────────┬──────────────┘
             ↓                ↓                ↓
┌─────────────────────────────────────────────────────────────┐
│                      Core Services Layer                     │
│                                                               │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────┐ │
│  │ Capsule Manager  │  │  Adapter Registry │  │  Version  │ │
│  │  - CRUD ops      │  │  - Claude adapter │  │  Control  │ │
│  │  - Validation    │  │  - GPT adapter    │  │  - Diff   │ │
│  │  - Parsing       │  │  - Ollama adapter │  │  - History│ │
│  └──────────────────┘  └──────────────────┘  └───────────┘ │
└────────────┬────────────────┬────────────────┬──────────────┘
             ↓                ↓                ↓
┌─────────────────────────────────────────────────────────────┐
│                Agentic Flow Infrastructure                   │
│                                                               │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────┐ │
│  │    AgentDB       │  │  ModelRouter     │  │ Reasoning │ │
│  │   (SQLite)       │  │  (Multi-LLM)     │  │   Bank    │ │
│  │   - Storage      │  │  - Cost opt      │  │  - Memory │ │
│  │   - Indexing     │  │  - Selection     │  │  - Learn  │ │
│  └──────────────────┘  └──────────────────┘  └───────────┘ │
└─────────────────────────────────────────────────────────────┘
             ↓                ↓                ↓
┌─────────────────────────────────────────────────────────────┐
│                    External Services                         │
│                                                               │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────┐ │
│  │  Anthropic API   │  │   OpenAI API     │  │  Archon   │ │
│  │  (Claude/Skills) │  │      (GPT)       │  │  (Docs)   │ │
│  └──────────────────┘  └──────────────────┘  └───────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## Component Architecture

### 1. CLI Layer

**Technology:** commander.js + TypeScript
**Responsibility:** User interface and command routing

```typescript
// src/cli/index.ts
interface CLICommand {
  name: string;
  description: string;
  execute: (args: CommandArgs) => Promise<void>;
}

// Commands
capsule create <file> --name <name>
capsule list [--filter <pattern>]
capsule info <name>
capsule deploy <name> --target <llm>
capsule version history <name>
capsule export <name> [--format <format>]
```

**Key Features:**
- Colorful output (chalk)
- Progress indicators (ora)
- Interactive prompts (inquirer)
- Tab completion
- Error handling

---

### 2. Capsule Manager

**Technology:** TypeScript + Zod validation
**Responsibility:** Core CRUD operations for capsules

```typescript
// src/capsule/manager.ts
class CapsuleManager {
  constructor(
    private storage: AgentDB,
    private parser: CapsuleParser,
    private validator: CapsuleValidator
  ) {}

  async create(input: string, metadata: CapsuleMetadata): Promise<Capsule> {
    // 1. Parse YAML frontmatter + markdown
    const parsed = await this.parser.parse(input);

    // 2. Validate schema
    await this.validator.validate(parsed);

    // 3. Store in AgentDB
    const capsule = await this.storage.create(parsed);

    // 4. Create initial version
    await this.version.commit(capsule.id, 'Initial creation');

    return capsule;
  }

  async read(id: string): Promise<Capsule> { }
  async update(id: string, changes: Partial<Capsule>): Promise<Capsule> { }
  async delete(id: string): Promise<void> { }
  async list(filter?: string): Promise<Capsule[]> { }
}
```

**Key Operations:**
- Parse Skills-compatible format (YAML + Markdown)
- Validate against schema
- Store in AgentDB (SQLite)
- Track versions
- Query and filter

---

### 3. Adapter System

**Technology:** Strategy pattern + TypeScript
**Responsibility:** Deploy capsules to different LLM platforms

```typescript
// src/adapters/base.ts
interface LLMAdapter {
  name: string;

  // Check if credentials are configured
  isConfigured(): Promise<boolean>;

  // Deploy capsule to this LLM
  deploy(capsule: Capsule): Promise<DeploymentResult>;

  // Remove capsule from this LLM
  undeploy(capsuleId: string): Promise<void>;

  // Test if deployment is working
  test(capsuleId: string, testQuery: string): Promise<string>;
}

// src/adapters/claude.ts
class ClaudeAdapter implements LLMAdapter {
  name = 'claude';

  async deploy(capsule: Capsule): Promise<DeploymentResult> {
    // 1. Convert capsule to Skills format
    const skill = this.toSkillsFormat(capsule);

    // 2. Call Anthropic Skills API
    const response = await this.anthropic.skills.create({
      name: skill.name,
      description: skill.description,
      instructions: skill.content
    });

    // 3. Track deployment
    return {
      platform: 'claude',
      skillId: response.id,
      status: 'deployed',
      deployedAt: new Date()
    };
  }

  private toSkillsFormat(capsule: Capsule): SkillFormat {
    // Convert Context Capsule → Anthropic Skill
  }
}

// src/adapters/gpt.ts
class GPTAdapter implements LLMAdapter {
  name = 'gpt';

  async deploy(capsule: Capsule): Promise<DeploymentResult> {
    // 1. Convert to Custom Instructions format
    const instructions = this.toCustomInstructions(capsule);

    // 2. Use OpenAI API (custom instructions endpoint)
    // Note: May require file upload for resources

    // 3. Track deployment
  }
}

// src/adapters/ollama.ts
class OllamaAdapter implements LLMAdapter {
  name = 'ollama';

  async deploy(capsule: Capsule): Promise<DeploymentResult> {
    // 1. Detect running Ollama models
    const models = await this.ollama.list();

    // 2. Prepare system prompt
    const systemPrompt = this.toSystemPrompt(capsule);

    // 3. Store for later injection (per-conversation)
    // Note: Ollama doesn't have persistent memory like Skills
  }
}

// src/adapters/registry.ts
class AdapterRegistry {
  private adapters = new Map<string, LLMAdapter>();

  register(adapter: LLMAdapter): void {
    this.adapters.set(adapter.name, adapter);
  }

  get(name: string): LLMAdapter | undefined {
    return this.adapters.get(name);
  }

  listAvailable(): LLMAdapter[] {
    return Array.from(this.adapters.values())
      .filter(a => a.isConfigured());
  }
}
```

---

### 4. Version Control System

**Technology:** Git-inspired versioning + SQLite
**Responsibility:** Track capsule changes over time

```typescript
// src/version/manager.ts
class VersionManager {
  async commit(
    capsuleId: string,
    message: string,
    changes: CapsuleChanges
  ): Promise<Version> {
    // 1. Get current version
    const current = await this.getCurrentVersion(capsuleId);

    // 2. Compute diff
    const diff = this.computeDiff(current, changes);

    // 3. Create new version
    const version = {
      id: uuid(),
      capsuleId,
      version: this.nextVersion(current.version), // e.g., 1.2.0 → 1.3.0
      message,
      diff,
      createdAt: new Date(),
      parentVersion: current.id
    };

    // 4. Store version
    await this.storage.storeVersion(version);

    return version;
  }

  async history(capsuleId: string): Promise<Version[]> {
    return this.storage.getVersionHistory(capsuleId);
  }

  async diff(capsuleId: string, v1: string, v2: string): Promise<Diff> {
    const version1 = await this.storage.getVersion(capsuleId, v1);
    const version2 = await this.storage.getVersion(capsuleId, v2);
    return this.computeDiff(version1.content, version2.content);
  }

  async rollback(capsuleId: string, targetVersion: string): Promise<void> {
    // 1. Get target version
    const version = await this.storage.getVersion(capsuleId, targetVersion);

    // 2. Restore capsule to that state
    await this.storage.updateCapsule(capsuleId, version.content);

    // 3. Create rollback commit
    await this.commit(capsuleId, `Rollback to ${targetVersion}`, version.content);
  }
}
```

---

### 5. Storage Layer (AgentDB Integration)

**Technology:** Agentic Flow AgentDB (SQLite + custom extensions)
**Responsibility:** Persistent storage with indexing

```typescript
// src/storage/agentdb.ts
import { AgentDB } from 'agentic-flow/agentdb';

class CapsuleStorage {
  private db: AgentDB;

  async init(): Promise<void> {
    this.db = new AgentDB();
    await this.db.initialize();

    // Create custom tables for capsules
    await this.createSchema();
  }

  private async createSchema(): Promise<void> {
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS capsules (
        id TEXT PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        description TEXT,
        content TEXT NOT NULL,
        metadata JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS versions (
        id TEXT PRIMARY KEY,
        capsule_id TEXT NOT NULL,
        version TEXT NOT NULL,
        message TEXT,
        diff JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        parent_version TEXT,
        FOREIGN KEY (capsule_id) REFERENCES capsules(id)
      );

      CREATE TABLE IF NOT EXISTS deployments (
        id TEXT PRIMARY KEY,
        capsule_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        external_id TEXT,
        status TEXT,
        deployed_at TIMESTAMP,
        FOREIGN KEY (capsule_id) REFERENCES capsules(id)
      );

      CREATE INDEX idx_capsules_name ON capsules(name);
      CREATE INDEX idx_versions_capsule ON versions(capsule_id);
      CREATE INDEX idx_deployments_capsule ON deployments(capsule_id);
    `);
  }

  async createCapsule(data: CapsuleData): Promise<Capsule> {
    // Insert into capsules table
  }

  async getCapsule(id: string): Promise<Capsule> {
    // Query capsules table
  }

  async listCapsules(filter?: string): Promise<Capsule[]> {
    // Query with optional filter
  }
}
```

---

## Data Model

### Capsule Format

```yaml
---
# Metadata (YAML frontmatter)
version: 1.0
name: python-expert
description: Python programming expertise with best practices and patterns
author: clemens@example.com
created: 2025-10-31T10:00:00Z
updated: 2025-10-31T12:00:00Z

# Compatibility
llms: [claude-3, gpt-4, llama-3]
min_context: 32k

# Version Control
capsule_version: 1.0.0
parent_version: null

# Optional: Data sources
sources:
  - type: archon
    kb_id: python-docs-123
    last_sync: 2025-10-31T10:00:00Z
---

# Python Expert

This capsule contains comprehensive Python programming expertise.

## Core Concepts

### Object-Oriented Programming

Classes, inheritance, polymorphism...

### Functional Programming

Lambda functions, map/reduce/filter...

## Best Practices

1. Use type hints for better IDE support
2. Follow PEP 8 style guidelines
3. Write docstrings for all functions

## Common Patterns

### Singleton Pattern
```python
class Singleton:
    _instance = None
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
```

## Resources

- Official Python Docs: https://docs.python.org
- PEP 8 Style Guide: https://pep8.org
```

---

### Database Schema

```sql
-- Capsules
CREATE TABLE capsules (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  content TEXT NOT NULL,  -- Full markdown with frontmatter
  metadata JSON,          -- Parsed frontmatter
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Versions
CREATE TABLE versions (
  id TEXT PRIMARY KEY,
  capsule_id TEXT NOT NULL,
  version TEXT NOT NULL,
  message TEXT,
  diff JSON,
  content_snapshot TEXT,  -- Full capsule content at this version
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  parent_version TEXT,
  FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
);

-- Deployments
CREATE TABLE deployments (
  id TEXT PRIMARY KEY,
  capsule_id TEXT NOT NULL,
  platform TEXT NOT NULL,  -- 'claude', 'gpt', 'ollama'
  external_id TEXT,        -- Skills ID, GPT ID, etc.
  status TEXT,             -- 'deployed', 'failed', 'removed'
  deployed_at TIMESTAMP,
  metadata JSON,           -- Platform-specific data
  FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
);

-- Sources (for auto-updates)
CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  capsule_id TEXT NOT NULL,
  type TEXT NOT NULL,      -- 'archon', 'rss', 'api'
  config JSON,             -- Source-specific config
  last_sync TIMESTAMP,
  enabled BOOLEAN DEFAULT TRUE,
  FOREIGN KEY (capsule_id) REFERENCES capsules(id) ON DELETE CASCADE
);
```

---

## Integration Points

### 1. Agentic Flow

```typescript
// Use AgentDB for storage
import { AgentDB } from 'agentic-flow/agentdb';

// Use ModelRouter for deployment
import { ModelRouter } from 'agentic-flow/router';

// Use ReasoningBank for learning
import * as reasoningbank from 'agentic-flow/reasoningbank';
```

**Benefits:**
- Proven storage system
- Multi-model optimization
- Learning capabilities
- 213 MCP tools

---

### 2. Anthropic Skills API

```typescript
// Deploy to Claude via Skills API
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const skill = await anthropic.skills.create({
  name: 'python-expert',
  description: 'Python programming expertise',
  instructions: capsuleContent,
  // Optional: code execution tools
  tools: [{ type: 'code_execution' }]
});
```

---

### 3. Archon Integration

```typescript
// Import knowledge from Archon
const archonClient = new ArchonClient('http://localhost:3737');

const knowledge = await archonClient.exportKnowledgeBase(kbId);

const capsule = await capsuleManager.createFromArchon({
  knowledge,
  name: 'archon-export',
  description: 'Exported from Archon KB'
});
```

---

## Security Architecture

### 1. Credential Management

```typescript
// Use OS keychain for secure storage
import keytar from 'keytar';

class CredentialManager {
  async setAPIKey(service: string, apiKey: string): Promise<void> {
    await keytar.setPassword('context-capsules', service, apiKey);
  }

  async getAPIKey(service: string): Promise<string | null> {
    return await keytar.getPassword('context-capsules', service);
  }
}
```

---

### 2. Encryption at Rest

```typescript
// Encrypt sensitive capsule content
import crypto from 'crypto';

class Encryption {
  encrypt(data: string, key: Buffer): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return JSON.stringify({
      encrypted: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      tag: tag.toString('base64')
    });
  }
}
```

---

## Performance Considerations

### 1. Caching Strategy
- Cache parsed capsules in memory
- LRU cache for frequently accessed capsules
- Invalidate on updates

### 2. Indexing
- Full-text search on capsule content
- Index on name, description, tags
- Use AgentDB's built-in indexing

### 3. Lazy Loading
- Load capsule metadata first
- Load full content on demand
- Stream large capsules

---

## Error Handling

```typescript
// Custom error types
class CapsuleError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: any
  ) {
    super(message);
    this.name = 'CapsuleError';
  }
}

class ValidationError extends CapsuleError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', details);
  }
}

class DeploymentError extends CapsuleError {
  constructor(message: string, platform: string, details?: any) {
    super(message, 'DEPLOYMENT_ERROR', { platform, ...details });
  }
}
```

---

## Testing Strategy

### 1. Unit Tests
- Test each component in isolation
- Mock external dependencies
- >80% code coverage

### 2. Integration Tests
- Test adapter integrations with mocked APIs
- Test storage layer with SQLite
- Test full CLI workflows

### 3. E2E Tests
- Real deployment to test LLM platforms
- User workflow scenarios
- Performance benchmarks

---

## Deployment & Distribution

### 1. NPM Package
```json
{
  "name": "context-capsules",
  "version": "0.1.0",
  "bin": {
    "capsule": "./dist/cli/index.js"
  },
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts"
}
```

### 2. Installation
```bash
npm install -g context-capsules
capsule --version
```

### 3. Configuration
```bash
# First run setup
capsule init

# Configure API keys
capsule config set anthropic.api_key sk-ant-...
capsule config set openai.api_key sk-...
```

---

## Monitoring & Observability

### 1. Logging
- Structured JSON logs
- Log levels: DEBUG, INFO, WARN, ERROR
- Rotate logs daily

### 2. Metrics
- Capsule creation time
- Deployment success rate
- API call latency
- Error rates

### 3. User Analytics (Optional)
- Anonymous usage stats
- Feature adoption
- Performance metrics

---

## Future Considerations

### Phase 2 Features
- Knowledge graph extraction
- Advanced embeddings
- ML-based optimization
- Real-time collaboration

### Phase 3 Features
- Marketplace
- Advanced analytics
- Enterprise SSO
- Multi-tenant architecture

---

**Document Status:** Draft - Under Review
**Next Review:** Sprint 1 Completion
**Owner:** Architect Agent
