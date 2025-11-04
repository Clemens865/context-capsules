/**
 * Mock API responses for testing
 */

export const mockClaudeResponse = {
  id: 'skill_123',
  name: 'Test Skill',
  status: 'active',
  created_at: '2025-10-31T10:00:00Z',
};

export const mockGPTResponse = {
  id: 'asst_123',
  object: 'assistant',
  created_at: 1698765432,
  name: 'Test Assistant',
  instructions: 'Test instructions',
  model: 'gpt-4',
};

export const mockOllamaResponse = {
  model: 'llama3',
  created_at: '2025-10-31T10:00:00Z',
  response: 'Model loaded successfully',
  done: true,
};

export const mockAgentDBResponse = {
  success: true,
  data: {
    id: 'capsule_123',
    created_at: Date.now(),
  },
};

export const mockErrorResponses = {
  authError: {
    error: {
      type: 'authentication_error',
      message: 'Invalid API key',
    },
  },
  rateLimitError: {
    error: {
      type: 'rate_limit_error',
      message: 'Rate limit exceeded',
    },
  },
  serverError: {
    error: {
      type: 'server_error',
      message: 'Internal server error',
    },
  },
};
