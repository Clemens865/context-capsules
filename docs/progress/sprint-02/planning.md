# Sprint 2 Planning: LLM Adapters
**Sprint:** 2
**Duration:** Week 5-6 (November 21 - December 4, 2025)
**Goal:** Build cross-platform deployment adapters for Claude, GPT, and Ollama

---

## Sprint Goals

### Primary Objectives
1. ✅ Implement adapter framework with common interface
2. ✅ Build Claude adapter using Anthropic Skills API
3. ✅ Build GPT adapter using OpenAI Custom Instructions
4. ✅ Build Ollama adapter for local models
5. ✅ Create deployment tracking system
6. ✅ Achieve >80% test coverage for adapters

### Success Criteria
- [ ] Deploy capsule to Claude in <10 seconds
- [ ] Deploy capsule to GPT successfully
- [ ] Deploy capsule to Ollama successfully
- [ ] Track deployment status in database
- [ ] All adapter tests passing
- [ ] Documentation complete

---

## User Stories

### US-1: Deploy to Claude
**As a** developer
**I want to** deploy my capsule to Claude
**So that** I can use it in Claude.ai or Claude Code

**Acceptance Criteria:**
- [ ] Convert capsule to Skills format
- [ ] Call Anthropic Skills API
- [ ] Store Skills ID
- [ ] Track deployment status
- [ ] Handle errors gracefully

**Command:**
```bash
capsule deploy python-expert --target claude
```

---

### US-2: Deploy to GPT
**As a** developer
**I want to** deploy my capsule to GPT
**So that** I can use it in ChatGPT

**Acceptance Criteria:**
- [ ] Convert capsule to Custom Instructions format
- [ ] Handle file uploads if needed
- [ ] Store deployment reference
- [ ] Validate successful deployment

**Command:**
```bash
capsule deploy python-expert --target gpt
```

---

### US-3: Deploy to Ollama
**As a** developer
**I want to** deploy my capsule to Ollama
**So that** I can use it with local models

**Acceptance Criteria:**
- [ ] Detect running Ollama instance
- [ ] Convert to system prompt format
- [ ] Handle context size limitations
- [ ] Store configuration

**Command:**
```bash
capsule deploy python-expert --target ollama
```

---

### US-4: List Deployments
**As a** developer
**I want to** see where my capsules are deployed
**So that** I can manage my deployments

**Command:**
```bash
capsule deployments python-expert
```

---

## Technical Tasks

### Backend Developer Tasks

#### 1. Adapter Framework (Priority: P0)
- [ ] Design `BaseAdapter` interface
- [ ] Define adapter methods (deploy, undeploy, test)
- [ ] Create adapter registry
- [ ] Implement credential management
- [ ] Write adapter framework tests

**Estimated Time:** 6 hours

---

#### 2. Claude Adapter (Priority: P0)
- [ ] Research Anthropic Skills API
- [ ] Implement Skills format conversion
- [ ] Add authentication (API key)
- [ ] Call Skills create endpoint
- [ ] Handle Skills API errors
- [ ] Write Claude adapter tests

**Estimated Time:** 8 hours

**API Reference:**
```typescript
// Anthropic Skills API (hypothetical - adjust to actual API)
POST /v1/skills
{
  "name": "python-expert",
  "description": "Python programming expertise",
  "instructions": "...",
  "tools": []
}
```

---

#### 3. GPT Adapter (Priority: P0)
- [ ] Research OpenAI Custom Instructions API
- [ ] Implement format conversion
- [ ] Add authentication (API key)
- [ ] Handle file uploads (if applicable)
- [ ] Write GPT adapter tests

**Estimated Time:** 8 hours

---

#### 4. Ollama Adapter (Priority: P1)
- [ ] Detect Ollama installation
- [ ] Convert to system prompt
- [ ] Handle context size limits
- [ ] Test with different models
- [ ] Write Ollama adapter tests

**Estimated Time:** 6 hours

---

#### 5. Deployment Tracking (Priority: P0)
- [ ] Extend database schema (deployments table)
- [ ] Implement deployment CRUD
- [ ] Track deployment status
- [ ] Add deployment history
- [ ] Write deployment tracking tests

**Estimated Time:** 4 hours

---

### Integration Agent Tasks

#### 1. Anthropic Skills API Integration (Priority: P0)
- [ ] Set up Anthropic SDK
- [ ] Test API authentication
- [ ] Implement Skills create/update/delete
- [ ] Handle API rate limits
- [ ] Write integration tests

**Estimated Time:** 6 hours

---

#### 2. OpenAI API Integration (Priority: P0)
- [ ] Set up OpenAI SDK
- [ ] Test API authentication
- [ ] Implement Custom Instructions
- [ ] Handle API errors
- [ ] Write integration tests

**Estimated Time:** 6 hours

---

#### 3. Ollama Integration (Priority: P1)
- [ ] Install Ollama locally for testing
- [ ] Test model detection
- [ ] Test prompt injection
- [ ] Validate context handling
- [ ] Write integration tests

**Estimated Time:** 4 hours

---

### CLI Developer Tasks

#### 1. Deploy Command (Priority: P0)
- [ ] Implement `capsule deploy <name> --target <platform>`
- [ ] Add target selection (claude/gpt/ollama)
- [ ] Show deployment progress
- [ ] Display deployment status
- [ ] Handle errors

**Estimated Time:** 4 hours

---

#### 2. Deployment Management Commands (Priority: P1)
- [ ] Implement `capsule deployments <name>` (list deployments)
- [ ] Implement `capsule undeploy <name> --target <platform>`
- [ ] Show deployment details
- [ ] Format output nicely

**Estimated Time:** 4 hours

---

#### 3. Configuration Command (Priority: P1)
- [ ] Implement `capsule config set anthropic.api_key <key>`
- [ ] Implement `capsule config set openai.api_key <key>`
- [ ] Secure credential storage (OS keychain)
- [ ] Validate API keys
- [ ] Write config tests

**Estimated Time:** 4 hours

---

### Testing Agent Tasks

#### 1. Adapter Tests (Priority: P0)
- [ ] Test BaseAdapter interface
- [ ] Test Claude adapter (mocked API)
- [ ] Test GPT adapter (mocked API)
- [ ] Test Ollama adapter
- [ ] Test adapter registry

**Estimated Time:** 8 hours

---

#### 2. Integration Tests (Priority: P0)
- [ ] Test end-to-end deployment to Claude (real API)
- [ ] Test end-to-end deployment to GPT (real API)
- [ ] Test deployment tracking
- [ ] Test error scenarios
- [ ] Test concurrent deployments

**Estimated Time:** 6 hours

---

#### 3. CLI Tests (Priority: P1)
- [ ] Test deploy command
- [ ] Test deployments command
- [ ] Test undeploy command
- [ ] Test config command
- [ ] Test error handling

**Estimated Time:** 4 hours

---

### Documentation Agent Tasks

#### 1. Adapter Documentation (Priority: P0)
- [ ] Document adapter architecture
- [ ] Create adapter development guide
- [ ] Document each adapter (Claude, GPT, Ollama)
- [ ] Add examples for each platform

**Estimated Time:** 3 hours

---

#### 2. Deployment Guide (Priority: P0)
- [ ] Write deployment user guide
- [ ] Document API key setup
- [ ] Add troubleshooting section
- [ ] Create video tutorial script

**Estimated Time:** 3 hours

---

#### 3. API Reference (Priority: P1)
- [ ] Document adapter API
- [ ] Document deployment API
- [ ] Add code examples
- [ ] Generate API docs from TypeScript

**Estimated Time:** 2 hours

---

## Timeline

### Week 5 (Days 1-5)
**Focus:** Adapter framework and Claude

**Day 1 (Monday):**
- Architect: Finalize adapter design
- Backend: Start BaseAdapter interface
- Integration: Research Anthropic Skills API
- Testing: Set up adapter test framework

**Day 2 (Tuesday):**
- Backend: Complete adapter framework
- Integration: Anthropic SDK setup
- Testing: Framework tests
- Docs: Start adapter documentation

**Day 3 (Wednesday):**
- Backend: Claude adapter implementation
- Integration: Skills API integration
- Testing: Claude adapter tests
- Docs: Claude adapter guide

**Day 4 (Thursday):**
- Backend: Start GPT adapter
- Integration: OpenAI API integration
- Testing: GPT adapter tests
- CLI: Deploy command start

**Day 5 (Friday):**
- All: Sprint review midpoint
- Backend: Complete GPT adapter
- Testing: Integration tests
- CLI: Complete deploy command

---

### Week 6 (Days 6-10)
**Focus:** Ollama, deployment tracking, polish

**Day 6 (Monday):**
- Backend: Ollama adapter
- Integration: Ollama testing
- CLI: Deployment management commands
- Docs: Deployment guide

**Day 7 (Tuesday):**
- Backend: Deployment tracking
- Integration: End-to-end tests
- CLI: Config command
- Testing: Full integration suite

**Day 8 (Wednesday):**
- All: Bug fixes and polish
- Testing: Edge cases
- Docs: Troubleshooting guide

**Day 9 (Thursday):**
- All: Final testing
- Architect: Final reviews
- Docs: README update
- Demo preparation

**Day 10 (Friday):**
- All: Sprint review
- Architect: Sprint summary
- Team: Retrospective
- Plan: Sprint 3 planning

---

## Dependencies

### External Dependencies
- ⏳ Anthropic SDK (`@anthropic-ai/sdk`)
- ⏳ OpenAI SDK (`openai`)
- ⏳ Keytar (for credential storage)
- ⏳ Ollama (local installation for testing)

### Internal Dependencies
- ✅ CapsuleManager (Sprint 1)
- ✅ CapsuleStorage (Sprint 1)
- ✅ CLI framework (Sprint 1)

---

## Risks & Mitigation

### Risk 1: Skills API Not Available/Stable
**Probability:** Medium
**Impact:** High
**Mitigation:**
- Start with documentation research
- Have fallback: direct MCP integration
- Alternative: Use Projects API if Skills unavailable

### Risk 2: API Key Management Complexity
**Probability:** Low
**Impact:** Medium
**Mitigation:**
- Use established libraries (keytar)
- Fallback to env vars
- Document setup clearly

### Risk 3: Ollama Detection Issues
**Probability:** Medium
**Impact:** Low
**Mitigation:**
- Test on multiple platforms
- Provide manual configuration option
- Clear error messages

---

## Definition of Done

A task is "done" when:
- ✅ Code is implemented
- ✅ Unit tests written and passing
- ✅ Integration tests passing
- ✅ Code reviewed by Architect
- ✅ Documentation updated
- ✅ No known bugs

A sprint is "done" when:
- ✅ All P0 tasks completed
- ✅ >80% test coverage
- ✅ All tests passing
- ✅ Documentation complete
- ✅ Demo-ready
- ✅ Can deploy to all 3 platforms

---

## Sprint Metrics

### Code Metrics (Target)
- Lines of Code: ~800-1,000
- Test Coverage: >80%
- Tests Written: ~80-100
- Files Created: ~15-20

### Velocity Metrics (Target)
- Tasks Completed: >90%
- Blockers Resolved: <24h
- Code Review Time: <12h
- Daily Commits: >3

---

## Notes

### Technical Decisions Made
1. Use official SDKs (Anthropic, OpenAI) rather than direct HTTP
2. Keytar for secure credential storage
3. Adapter pattern for extensibility
4. Database tracking for deployment history

### Deferred to Later Sprints
- Auto-deployment on capsule updates (Sprint 3)
- Multi-target deployment in one command (Sprint 3)
- Deployment rollback (Sprint 3)
- Advanced configuration (Sprint 3+)

---

## Approval

**Sprint Leader:** Architect Agent
**Product Owner:** Clemens
**Status:** DRAFT - Pending Approval
**Start Date:** November 21, 2025
**End Date:** December 4, 2025

---

**Next Review:** November 27, 2025 (Mid-sprint check-in)
**Sprint 1 Review:** November 20, 2025 (Before Sprint 2 starts)
