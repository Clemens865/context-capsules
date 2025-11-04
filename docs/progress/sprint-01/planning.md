# Sprint 1 Planning: Core Engine
**Sprint:** 1
**Duration:** Week 3-4 (November 7-20, 2025)
**Goal:** Build core capsule management and storage system

---

## Sprint Goals

### Primary Objectives
1. ✅ Implement Capsule Manager with CRUD operations
2. ✅ Build YAML frontmatter + Markdown parser
3. ✅ Integrate AgentDB for storage
4. ✅ Create basic CLI (create, list, info)
5. ✅ Achieve >80% test coverage

### Success Criteria
- [ ] Create capsule from markdown file in <5 minutes
- [ ] Store and retrieve capsules from SQLite
- [ ] Skills-compatible format validated
- [ ] All core tests passing
- [ ] Documentation complete

---

## User Stories

### US-1: Create Capsule from Markdown
**As a** developer
**I want to** create a capsule from a markdown file
**So that** I can package my expertise

**Acceptance Criteria:**
- [ ] Parse YAML frontmatter
- [ ] Extract markdown content
- [ ] Validate required fields
- [ ] Store in database
- [ ] Return capsule ID

**Command:**
```bash
capsule create python-guide.md --name "Python Expert"
```

---

### US-2: List All Capsules
**As a** developer
**I want to** see all my capsules
**So that** I can manage my expertise library

**Acceptance Criteria:**
- [ ] Display capsule name, description, created date
- [ ] Support filtering by name pattern
- [ ] Show deployment status
- [ ] Format output nicely

**Command:**
```bash
capsule list
capsule list --filter "python*"
```

---

### US-3: View Capsule Details
**As a** developer
**I want to** see detailed information about a capsule
**So that** I can understand what it contains

**Acceptance Criteria:**
- [ ] Show full metadata
- [ ] Display content preview
- [ ] List deployments
- [ ] Show version info

**Command:**
```bash
capsule info python-expert
```

---

## Technical Tasks

### Backend Developer Tasks

#### 1. Capsule Manager (Priority: P0)
- [ ] Design TypeScript interfaces
  - `Capsule` interface
  - `CapsuleMetadata` interface
  - `CapsuleData` type
- [ ] Implement CapsuleManager class
  - `create()` method
  - `read()` method
  - `update()` method
  - `delete()` method
  - `list()` method
- [ ] Write unit tests (>80% coverage)

**Estimated Time:** 8 hours

---

#### 2. Parser System (Priority: P0)
- [ ] YAML frontmatter parser
  - Parse YAML section
  - Validate required fields
  - Type validation
- [ ] Markdown content extractor
  - Separate frontmatter from content
  - Preserve formatting
- [ ] Error handling
- [ ] Write parser tests

**Estimated Time:** 6 hours

---

#### 3. Validator (Priority: P0)
- [ ] Schema definition (Zod)
  - Metadata schema
  - Content schema
  - Version schema
- [ ] Validation logic
  - Required fields
  - Type checking
  - Format validation
- [ ] Error messages
- [ ] Write validation tests

**Estimated Time:** 4 hours

---

#### 4. CLI Commands (Priority: P0)
- [ ] CLI framework setup (commander.js)
- [ ] `capsule create` command
  - File reading
  - Options parsing
  - Error handling
  - Success output
- [ ] `capsule list` command
  - Formatting
  - Filtering
  - Sorting
- [ ] `capsule info` command
  - Detail display
  - Pretty formatting
- [ ] Write CLI tests

**Estimated Time:** 8 hours

---

### Integration Agent Tasks

#### 1. AgentDB Setup (Priority: P0)
- [ ] Install and configure AgentDB
- [ ] Create database schema
  - Capsules table
  - Versions table
  - Deployments table
- [ ] Create indexes
- [ ] Test database operations

**Estimated Time:** 4 hours

---

#### 2. Storage Layer (Priority: P0)
- [ ] Implement CapsuleStorage class
  - `createCapsule()` method
  - `getCapsule()` method
  - `updateCapsule()` method
  - `deleteCapsule()` method
  - `listCapsules()` method
- [ ] Transaction handling
- [ ] Error handling
- [ ] Write storage tests

**Estimated Time:** 6 hours

---

#### 3. Skills Format Compatibility (Priority: P1)
- [ ] Research Skills format specification
- [ ] Implement format validator
  - Check YAML structure
  - Validate required fields
  - Test with example Skills
- [ ] Create compatibility tests
- [ ] Document differences

**Estimated Time:** 4 hours

---

### Testing Agent Tasks

#### 1. Test Framework Setup (Priority: P0)
- [ ] Configure Vitest
- [ ] Set up test utilities
- [ ] Configure coverage reporting
- [ ] Create test helpers

**Estimated Time:** 2 hours

---

#### 2. Unit Tests (Priority: P0)
- [ ] CapsuleManager tests
  - Create capsule test
  - Read capsule test
  - Update capsule test
  - Delete capsule test
  - List capsules test
- [ ] Parser tests
  - Valid YAML test
  - Invalid YAML test
  - Edge cases
- [ ] Validator tests
  - Schema validation
  - Error cases
- [ ] Storage tests
  - CRUD operations
  - Transaction tests

**Estimated Time:** 10 hours

---

#### 3. CLI Tests (Priority: P1)
- [ ] Test each command
  - `create` command
  - `list` command
  - `info` command
- [ ] Test error handling
- [ ] Test output formatting

**Estimated Time:** 4 hours

---

### Documentation Agent Tasks

#### 1. Project README (Priority: P0)
- [ ] Project overview
- [ ] Quick start guide
- [ ] Installation instructions
- [ ] Basic usage examples
- [ ] Link to detailed docs

**Estimated Time:** 3 hours

---

#### 2. CLI Reference (Priority: P0)
- [ ] Command documentation
  - `capsule create`
  - `capsule list`
  - `capsule info`
- [ ] Option descriptions
- [ ] Examples for each command

**Estimated Time:** 2 hours

---

#### 3. Architecture Documentation (Priority: P1)
- [ ] Update system design doc
- [ ] Create data model diagram
- [ ] Document component interactions
- [ ] Add code examples

**Estimated Time:** 3 hours

---

#### 4. Example Capsules (Priority: P1)
- [ ] Create 3 example capsules
  - Python programming expert
  - GDPR compliance
  - React best practices
- [ ] Document creation process
- [ ] Add to examples/ folder

**Estimated Time:** 2 hours

---

### Architect Agent Tasks

#### 1. Technical Decisions (Priority: P0)
- [ ] Finalize data model
  - Capsule structure
  - Version schema
  - Deployment tracking
- [ ] Review parser approach
- [ ] Validate storage strategy
- [ ] Document decisions

**Estimated Time:** 4 hours

---

#### 2. Code Reviews (Priority: P0)
- [ ] Review CapsuleManager implementation
- [ ] Review parser implementation
- [ ] Review storage implementation
- [ ] Review CLI implementation
- [ ] Provide feedback and approve

**Estimated Time:** 6 hours

---

#### 3. Sprint Management (Priority: P0)
- [ ] Daily standup reviews
- [ ] Blocker resolution
- [ ] Progress tracking
- [ ] Mid-sprint adjustment
- [ ] Sprint summary report

**Estimated Time:** 4 hours

---

## Timeline

### Week 3 (Days 1-5)
**Focus:** Core implementation

**Day 1 (Monday):**
- Architect: Finalize data model
- Backend: Start CapsuleManager
- Integration: AgentDB setup
- Testing: Test framework setup
- Docs: Start README

**Day 2 (Tuesday):**
- Backend: Complete CapsuleManager
- Integration: Storage layer implementation
- Testing: CapsuleManager tests
- Docs: CLI reference

**Day 3 (Wednesday):**
- Backend: Parser implementation
- Integration: Skills format compatibility
- Testing: Parser tests
- Docs: Architecture updates

**Day 4 (Thursday):**
- Backend: Validator implementation
- Integration: Storage tests
- Testing: Validator tests
- Docs: Example capsules

**Day 5 (Friday):**
- Backend: Start CLI commands
- All: Sprint review preparation
- Architect: Code reviews
- Testing: Coverage check

---

### Week 4 (Days 6-10)
**Focus:** CLI and polish

**Day 6 (Monday):**
- Backend: Complete CLI commands
- Integration: CLI integration
- Testing: CLI tests
- Docs: Usage examples

**Day 7 (Tuesday):**
- Backend: Bug fixes
- Integration: End-to-end testing
- Testing: Integration tests
- Docs: Tutorial creation

**Day 8 (Wednesday):**
- All: Polish and refinement
- Testing: Full test suite
- Docs: Documentation review

**Day 9 (Thursday):**
- All: Final testing
- Architect: Final reviews
- Docs: README finalization

**Day 10 (Friday):**
- All: Sprint review
- Architect: Sprint summary
- Team: Retrospective
- Plan: Sprint 2 planning

---

## Dependencies

### External Dependencies
- ✅ Agentic Flow (AgentDB) - Installed
- ✅ TypeScript - Configured
- ✅ Vitest - To be configured
- ⏳ Example markdown files - To be created

### Internal Dependencies
- CapsuleManager ← Parser, Validator
- CLI ← CapsuleManager, Storage
- Storage ← AgentDB
- Tests ← All components

---

## Risks & Mitigation

### Risk 1: AgentDB Learning Curve
**Probability:** Medium
**Impact:** Medium
**Mitigation:** Integration Agent dedicates Day 1 to setup and testing

### Risk 2: Parser Complexity
**Probability:** Low
**Impact:** Medium
**Mitigation:** Use established libraries (gray-matter for YAML)

### Risk 3: Time Estimation
**Probability:** Medium
**Impact:** Low
**Mitigation:** Daily progress check, adjust scope if needed

---

## Definition of Done

A task is "done" when:
- ✅ Code is implemented
- ✅ Unit tests written and passing
- ✅ Code reviewed by Architect
- ✅ Documentation updated
- ✅ No known bugs
- ✅ Committed to repository

A sprint is "done" when:
- ✅ All P0 tasks completed
- ✅ >80% test coverage
- ✅ All tests passing
- ✅ Documentation complete
- ✅ Demo-ready

---

## Sprint Metrics

### Code Metrics (Target)
- Lines of Code: ~1,000-1,500
- Test Coverage: >80%
- Tests Written: ~50-75
- Files Created: ~20-25

### Velocity Metrics (Target)
- Tasks Completed: >90%
- Blockers Resolved: <24h
- Code Review Time: <12h
- Daily Commits: >3

---

## Notes

### Technical Decisions Made
1. Using gray-matter for YAML parsing (proven library)
2. Zod for schema validation (type safety)
3. Commander.js for CLI (popular, well-documented)
4. AgentDB for storage (leverage Agentic Flow)

### Deferred to Later Sprints
- Deployment functionality (Sprint 2)
- Version control (Sprint 3)
- Export/import (Sprint 3)
- Web UI (Phase 2)

---

## Approval

**Sprint Leader:** Architect Agent
**Product Owner:** Clemens
**Status:** APPROVED
**Start Date:** November 7, 2025
**End Date:** November 20, 2025

---

**Next Review:** November 13, 2025 (Mid-sprint check-in)
