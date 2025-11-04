# Testing Strategy - Context Capsules

## Overview

This document outlines the comprehensive testing strategy for the Context Capsules project, ensuring high quality, reliability, and maintainability.

## Testing Philosophy

### Core Principles

1. **Test-Driven Development (TDD)**: Write tests before implementation
2. **Fast Feedback**: Tests should run quickly (<10s for unit tests)
3. **Isolated Tests**: No dependencies between test cases
4. **Repeatable**: Same input = same output, always
5. **Self-Validating**: Clear pass/fail, no manual verification
6. **Timely**: Tests written with or before code

### Quality Gates

**No code merges without:**
- ✅ All tests passing
- ✅ >80% code coverage
- ✅ No critical bugs
- ✅ Lint checks passing
- ✅ Type checks passing

## Test Pyramid

```
         /\
        /E2E\         <- Few (5%), slow, high-value
       /------\
      /Integr \      <- Moderate (15%), medium speed
     /----------\
    /   Unit     \   <- Many (80%), fast, focused
   /--------------\
```

### Distribution
- **Unit Tests**: 80% - Fast, isolated, comprehensive
- **Integration Tests**: 15% - Component interactions
- **E2E Tests**: 5% - Complete user journeys

## Test Coverage Requirements

### Sprint 1 (Weeks 3-4)
- **Target**: 80% overall coverage
- **Unit Tests**: Parser, Validator, Manager, Storage
- **Integration**: Basic CRUD workflows
- **E2E**: Simple CLI usage

### Sprint 2 (Weeks 5-6)
- **Target**: 85% overall coverage
- **Unit Tests**: All adapters (Claude, GPT, Ollama)
- **Integration**: Cross-platform deployment
- **E2E**: Multi-platform workflows

### Sprint 3 (Weeks 7-8)
- **Target**: 90% overall coverage
- **Unit Tests**: Version control, export/import
- **Integration**: Complete workflows
- **E2E**: Full user journeys

## Test Types & Responsibilities

### 1. Unit Tests (80% of tests)

**Purpose**: Test individual functions and classes in isolation

**Characteristics**:
- Fast (<100ms per test)
- Isolated (no external dependencies)
- Focused (one behavior per test)
- Comprehensive (all code paths)

**Components to Test**:

#### Capsule Module
```
tests/unit/capsule/
├── manager.test.ts      # CRUD operations
├── parser.test.ts       # YAML + Markdown parsing
├── validator.test.ts    # Schema validation
└── storage.test.ts      # AgentDB integration
```

**Test Cases**:
- ✅ Create capsule with valid data
- ✅ Reject invalid capsule
- ✅ Parse frontmatter correctly
- ✅ Validate schema compliance
- ✅ Store and retrieve capsules
- ✅ Handle errors gracefully

#### Adapters Module
```
tests/unit/adapters/
├── claude.test.ts       # Claude/Skills adapter
├── gpt.test.ts          # OpenAI adapter
├── ollama.test.ts       # Ollama adapter
└── registry.test.ts     # Adapter management
```

**Test Cases**:
- ✅ Authenticate with APIs
- ✅ Convert capsule formats
- ✅ Deploy to platforms
- ✅ Handle API errors
- ✅ Respect rate limits

#### CLI Module
```
tests/unit/cli/
├── create.test.ts       # Create command
├── deploy.test.ts       # Deploy command
├── list.test.ts         # List command
└── version.test.ts      # Version commands
```

**Test Cases**:
- ✅ Parse command arguments
- ✅ Execute commands correctly
- ✅ Display helpful output
- ✅ Handle errors gracefully

### 2. Integration Tests (15% of tests)

**Purpose**: Test component interactions and workflows

**Characteristics**:
- Medium speed (<5s per test)
- Multiple components
- Real dependencies (mocked APIs)
- End-to-end scenarios

**Test Scenarios**:

#### Workflow Tests
```
tests/integration/workflows.test.ts
```

**Scenarios**:
1. **Create → Store → Retrieve**
   - Create capsule from markdown
   - Store in database
   - Retrieve and verify

2. **Create → Deploy → Verify**
   - Create capsule
   - Deploy to Claude
   - Deploy to GPT
   - Deploy to Ollama
   - Verify all deployments

3. **Create → Update → Version → Rollback**
   - Create capsule v1.0.0
   - Update to v1.1.0
   - Update to v1.2.0
   - Rollback to v1.1.0
   - Verify rollback

4. **Export → Import → Verify**
   - Create capsule
   - Export to file
   - Import from file
   - Verify integrity

#### API Integration Tests
```
tests/integration/api-integration.test.ts
```

**Scenarios**:
- Anthropic Skills API
- OpenAI Assistants API
- Ollama API
- AgentDB operations

### 3. End-to-End Tests (5% of tests)

**Purpose**: Test complete user journeys via CLI

**Characteristics**:
- Slow (<30s per test)
- Real CLI execution
- Complete workflows
- User perspective

**Test Scenarios**:

#### First-Time User
```bash
# Onboarding flow
1. capsule init
2. capsule create --interactive
3. capsule deploy test-capsule --target claude
4. capsule list
5. capsule info test-capsule
```

#### Power User
```bash
# Advanced workflow
1. Create 3 capsules
2. Deploy to multiple platforms
3. Update capsule
4. Check version history
5. Export capsule
6. Share with colleague
```

#### Team Collaboration
```bash
# Sharing workflow
User A:
1. Create capsule
2. Export capsule
3. Send to User B

User B:
1. Import capsule
2. Deploy capsule
3. Verify content matches
```

## Test Data Management

### Fixtures

**Location**: `tests/fixtures/`

**Files**:
- `sample-capsules.ts` - Valid/invalid capsule data
- `mock-responses.ts` - API response mocks
- `test-files/` - Sample markdown files

**Usage**:
```typescript
import { validCapsule, invalidCapsules } from '@tests/fixtures/sample-capsules';

it('should validate correct capsule', () => {
  const result = validator.validate(validCapsule);
  expect(result.valid).toBe(true);
});
```

### Test Database

**Approach**: Temporary database per test

**Setup**:
```typescript
beforeEach(() => {
  // Create fresh test database
  testDb = createTestDatabase();
});

afterEach(() => {
  // Clean up test database
  await testDb.destroy();
});
```

**Location**: `.test-data/` (gitignored)

## Mocking Strategy

### External APIs

**Mock Level**: Unit tests = full mock, Integration = partial mock, E2E = real (if possible)

#### Anthropic API Mock
```typescript
vi.mock('@anthropic-ai/sdk', () => ({
  Anthropic: vi.fn().mockImplementation(() => ({
    skills: {
      create: vi.fn().mockResolvedValue(mockClaudeResponse),
      update: vi.fn().mockResolvedValue(mockClaudeResponse),
      delete: vi.fn().mockResolvedValue({ success: true }),
    },
  })),
}));
```

#### OpenAI API Mock
```typescript
vi.mock('openai', () => ({
  OpenAI: vi.fn().mockImplementation(() => ({
    beta: {
      assistants: {
        create: vi.fn().mockResolvedValue(mockGPTResponse),
      },
    },
  })),
}));
```

### File System

**Approach**: Use real file system with temp directory

```typescript
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'capsule-test-'));
```

## Performance Requirements

### Unit Tests
- Individual test: <100ms
- Full suite: <10 seconds
- Parallel execution: Enabled

### Integration Tests
- Individual test: <5 seconds
- Full suite: <2 minutes
- Database setup: <500ms

### E2E Tests
- Individual test: <30 seconds
- Full suite: <5 minutes
- CLI startup: <1 second

## Error Testing

### Error Categories to Test

1. **Validation Errors**
   - Invalid input format
   - Missing required fields
   - Type mismatches

2. **API Errors**
   - Authentication failures
   - Rate limits
   - Network errors
   - Server errors

3. **File System Errors**
   - File not found
   - Permission denied
   - Disk full

4. **Database Errors**
   - Connection failures
   - Constraint violations
   - Transaction failures

### Error Testing Pattern
```typescript
it('should handle authentication error', async () => {
  // Arrange
  const adapter = new ClaudeAdapter({ apiKey: 'invalid' });

  // Act & Assert
  await expect(adapter.deploy(capsule))
    .rejects
    .toThrow('Authentication failed');
});
```

## Security Testing

### Areas to Test

1. **Input Validation**
   - XSS prevention
   - SQL injection prevention
   - Command injection prevention

2. **Authentication**
   - API key validation
   - Credential storage
   - Token expiration

3. **Data Protection**
   - Encryption at rest
   - Secure transmission
   - No secrets in logs

### Security Test Examples
```typescript
describe('Security', () => {
  it('should prevent XSS in capsule content', () => {
    const malicious = '<script>alert("XSS")</script>';
    const sanitized = sanitize(malicious);
    expect(sanitized).not.toContain('<script>');
  });

  it('should not log API keys', () => {
    const logs = captureL logs();
    adapter.authenticate({ apiKey: 'secret-key-123' });
    expect(logs).not.toContain('secret-key-123');
  });
});
```

## Continuous Integration

### GitHub Actions Workflow

```yaml
name: Tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test:coverage
      - uses: codecov/codecov-action@v3
```

### Pre-Commit Hook

```bash
#!/bin/bash
npm run lint || exit 1
npm run typecheck || exit 1
npm run test || exit 1
```

## Test Documentation

### Test Case Documentation

```typescript
/**
 * @test Capsule Creation
 * @description Validates capsule creation from markdown
 * @prerequisites Empty database
 * @steps
 *   1. Parse markdown file
 *   2. Validate structure
 *   3. Store in database
 *   4. Retrieve and verify
 * @expected Capsule created with correct data
 */
it('should create capsule from markdown', async () => {
  // Test implementation
});
```

### Coverage Reports

**Generate**: `npm run test:coverage`

**Output**:
- Text summary (console)
- HTML report (`coverage/index.html`)
- LCOV report (for CI)

**Review Frequency**: After each sprint

## Debugging Tests

### Running Single Test
```bash
npm run test -- tests/unit/capsule/parser.test.ts
```

### Debug Mode
```bash
npm run test -- --inspect-brk
```

### Verbose Output
```bash
npm run test -- --verbose
```

### Watch Mode
```bash
npm run test -- --watch
```

## Success Metrics

### Sprint 1 Goals
- ✅ 200+ unit tests written
- ✅ 80% code coverage
- ✅ All unit tests passing
- ✅ 10 integration tests
- ✅ 3 E2E tests

### Sprint 2 Goals
- ✅ 350+ unit tests
- ✅ 85% code coverage
- ✅ 20 integration tests
- ✅ 5 E2E tests
- ✅ <10s unit test execution

### Sprint 3 Goals
- ✅ 500+ unit tests
- ✅ 90% code coverage
- ✅ 30 integration tests
- ✅ 10 E2E tests
- ✅ Full CI/CD pipeline

## Review Schedule

- **Daily**: Test failures reviewed
- **Weekly**: Coverage reports reviewed
- **Sprint End**: Testing strategy reviewed

## References

- [Vitest Documentation](https://vitest.dev/)
- [Testing Best Practices](https://testingjavascript.com/)
- [Test-Driven Development](https://martinfowler.com/bliki/TestDrivenDevelopment.html)

---

**Status**: ✅ Complete
**Last Updated**: October 31, 2025
**Next Review**: November 7, 2025
