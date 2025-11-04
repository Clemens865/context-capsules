/**
 * Sample capsules for testing
 */

export const sampleMarkdown = `---
name: Python Expert
author: test@example.com
version: 1.0.0
domain: Programming/Python
language: en
tags:
  - python
  - programming
  - web
compatibility:
  llms:
    - claude-3
    - gpt-4
    - llama-3
  min_context: 32k
---

# Python Expert Capsule

This capsule contains expertise about Python programming.

## Core Concepts

### Object-Oriented Programming
Python supports object-oriented programming with classes and inheritance.

### List Comprehensions
Efficient way to create lists in Python:
\`\`\`python
squares = [x**2 for x in range(10)]
\`\`\`

### Async/Await
Modern Python supports asynchronous programming:
\`\`\`python
async def fetch_data():
    return await api.get_data()
\`\`\`

## Best Practices

1. Use type hints for better code documentation
2. Follow PEP 8 style guidelines
3. Write comprehensive docstrings
4. Use virtual environments for dependency management

## Common Patterns

### Singleton Pattern
\`\`\`python
class Singleton:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
\`\`\`

### Context Managers
\`\`\`python
with open('file.txt', 'r') as f:
    content = f.read()
\`\`\`
`;

export const sampleSkillFormat = {
  name: 'Python Expert',
  description: 'Expertise in Python programming',
  instructions: `You are a Python programming expert with deep knowledge of:
- Object-oriented programming
- Asynchronous programming
- Python best practices and patterns
- Modern Python features (3.10+)

When answering Python questions:
1. Use type hints in examples
2. Follow PEP 8 guidelines
3. Provide practical, runnable examples
4. Explain trade-offs and alternatives`,
  tags: ['python', 'programming'],
};

export const validCapsule = {
  id: 'test-capsule-1',
  metadata: {
    name: 'Test Capsule',
    author: 'test@example.com',
    created: new Date().toISOString(),
    updated: new Date().toISOString(),
    version: '1.0.0',
    domain: 'Testing',
    language: 'en',
    tags: ['test', 'sample'],
    compatibility: {
      llms: ['claude-3', 'gpt-4'],
      min_context: '32k',
      protocols: ['anthropic-api', 'openai-api'],
    },
  },
  content: {
    markdown: '# Test Content',
    sections: [
      {
        title: 'Introduction',
        content: 'This is a test capsule',
      },
    ],
  },
};

export const invalidCapsules = {
  missingName: {
    metadata: {
      author: 'test@example.com',
      version: '1.0.0',
      // name is missing
    },
  },
  invalidVersion: {
    metadata: {
      name: 'Invalid Version',
      version: 'not-semver',
    },
  },
  emptyContent: {
    metadata: {
      name: 'Empty Content',
      version: '1.0.0',
    },
    content: {
      markdown: '',
    },
  },
};

export const multipleVersions = [
  {
    version: '1.0.0',
    changes: ['Initial version'],
    timestamp: '2025-10-30T10:00:00Z',
  },
  {
    version: '1.1.0',
    changes: ['Added async examples'],
    timestamp: '2025-10-30T14:00:00Z',
  },
  {
    version: '1.2.0',
    changes: ['Updated type hints', 'Fixed formatting'],
    timestamp: '2025-10-31T09:00:00Z',
  },
];
