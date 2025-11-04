# Context Capsules Test Suite

Comprehensive testing infrastructure for the Context Capsules project.

## Test Structure

```
tests/
├── unit/              # Unit tests for individual components
│   ├── capsule/       # Capsule manager, parser, validator
│   ├── adapters/      # LLM adapter tests
│   ├── storage/       # Storage layer tests
│   └── cli/           # CLI command tests
├── integration/       # Integration tests for workflows
│   ├── workflows.test.ts        # Complete workflows
│   └── api-integration.test.ts  # External API tests
├── e2e/              # End-to-end tests
│   └── cli-workflow.test.ts    # CLI user journeys
├── fixtures/         # Test data and mocks
│   ├── sample-capsules.ts
│   └── mock-responses.ts
├── setup.ts          # Global test setup
├── vitest.config.ts  # Test configuration
└── README.md         # This file
```

## Running Tests

### All Tests
```bash
npm run test
```

### Watch Mode
```bash
npm run test -- --watch
```

### Coverage Report
```bash
npm run test:coverage
```

### Specific Test File
```bash
npm run test tests/unit/capsule/parser.test.ts
```

### Specific Test Suite
```bash
npm run test -- --grep "Capsule Parser"
```

## Test Categories

### Unit Tests
Tests individual functions and classes in isolation.

**Coverage Requirements:**
- Statements: >80%
- Branches: >75%
- Functions: >80%
- Lines: >80%

**Key Areas:**
- Capsule CRUD operations
- Parser (YAML + Markdown)
- Validator (schema validation)
- Storage (AgentDB integration)
- LLM Adapters (Claude, GPT, Ollama)
- CLI commands

### Integration Tests
Tests interactions between components and external services.

**Focus Areas:**
- Complete workflows (create → deploy → version)
- Cross-platform deployment
- API integrations (Anthropic, OpenAI, Ollama)
- Database operations
- Export/import workflows

### End-to-End Tests
Tests complete user journeys via CLI.

**Scenarios:**
- First-time user onboarding
- Power user workflows
- Team collaboration
- Error recovery

## Test Data

### Fixtures
Located in `tests/fixtures/`:
- `sample-capsules.ts` - Sample capsule data
- `mock-responses.ts` - Mocked API responses

### Test Database
- Temporary SQLite database created per test
- Cleaned up automatically after tests
- Location: `.test-data/test.db`

## Writing Tests

### Test Structure
```typescript
describe('Component Name', () => {
  describe('Feature Area', () => {
    it('should do something specific', async () => {
      // Arrange
      const input = createTestData();

      // Act
      const result = await componentFunction(input);

      // Assert
      expect(result).toBe(expected);
    });
  });
});
```

### Best Practices

1. **Test One Thing**: Each test should verify one behavior
2. **Descriptive Names**: Test names should explain what and why
3. **AAA Pattern**: Arrange, Act, Assert
4. **Mock External Dependencies**: Use vi.mock() for external APIs
5. **Clean Up**: Use beforeEach/afterEach for setup/teardown
6. **Test Edge Cases**: Empty inputs, null, boundaries, errors
7. **Fast Tests**: Unit tests should run in <100ms

### Mocking

#### External APIs
```typescript
import { vi } from 'vitest';

vi.mock('@anthropic-ai/sdk', () => ({
  Anthropic: vi.fn().mockImplementation(() => ({
    skills: {
      create: vi.fn().mockResolvedValue(mockResponse),
    },
  })),
}));
```

#### Database
```typescript
beforeEach(() => {
  // Create fresh test database
});

afterEach(() => {
  // Clean up test database
});
```

## Coverage Goals

### Phase 1 (MVP)
- Unit tests: >80% coverage
- Integration tests: Core workflows
- E2E tests: Basic CLI usage

### Phase 2 (Enterprise)
- Unit tests: >85% coverage
- Integration tests: All workflows
- E2E tests: Complete user journeys
- Performance tests: Load testing

## Performance Targets

### Unit Tests
- Individual test: <100ms
- Suite execution: <10 seconds

### Integration Tests
- Individual test: <5 seconds
- Suite execution: <2 minutes

### E2E Tests
- Individual test: <30 seconds
- Suite execution: <5 minutes

## Continuous Integration

Tests run automatically on:
- Every commit (pre-commit hook)
- Pull requests (GitHub Actions)
- Main branch pushes (GitHub Actions)

### CI Pipeline
1. Lint check
2. Type check
3. Unit tests
4. Integration tests
5. E2E tests (on main branch)
6. Coverage report

## Troubleshooting

### Tests Failing Locally
```bash
# Clear test database
rm -rf .test-data/

# Clear cache
npm run test -- --clearCache

# Run with verbose output
npm run test -- --verbose
```

### Database Issues
- Ensure `.test-data/` directory exists
- Check file permissions
- Verify SQLite is installed

### API Tests Failing
- Check API keys in environment
- Verify network connectivity
- Review rate limits

## Contributing

When adding new features:
1. Write tests first (TDD)
2. Ensure tests pass locally
3. Check coverage meets requirements
4. Update this README if needed

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Testing Best Practices](https://testingjavascript.com/)
- [Project PRD](../docs/context-capsules-prd.md)
- [Development Plan](../docs/DEVELOPMENT_PLAN.md)

## Test Status

✅ **Test Infrastructure**: Complete
⏳ **Unit Tests**: Ready for implementation
⏳ **Integration Tests**: Ready for implementation
⏳ **E2E Tests**: Ready for implementation

**Current Coverage**: 0% (no implementation yet)
**Target Coverage**: 80%+ (by end of Sprint 1)

---

Last Updated: October 31, 2025
