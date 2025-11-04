# Context Capsule Protocol

> **Docker for AI Expertise** - Package, version, and deploy AI knowledge across multiple platforms

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/tests-91%25%20passing-brightgreen)](./tests)

## 🚀 What is Context Capsule Protocol?

Context Capsule Protocol is a revolutionary system for packaging AI expertise into **version-controlled, platform-agnostic modules** that can be deployed across Claude, GPT, Ollama, and other LLMs.

Think of it as:
- **Git for AI Knowledge** - Version control for prompts and expertise
- **Docker for LLMs** - Package once, deploy everywhere  
- **npm for Expertise** - Shareable, reusable AI modules

### The Vision: "Neural Chip Injection" for AI

Just like a sci-fi robot receiving a skill chip, Context Capsules allow you to:
- 🔌 **Inject Expertise**: Deploy specialized knowledge instantly
- 🔄 **Hot-Swap Skills**: Switch between different capabilities
- 📈 **Track Evolution**: Full version history with diffs
- 🎯 **Fine-Tune Models**: Export training data automatically
- 🤖 **Self-Learning**: AI that improves its own capsules

## ✨ Key Features

- ✅ **Version Control**: Git-like versioning with semantic versioning, diffs, and rollback
- ✅ **Multi-Platform**: Deploy to Claude, GPT, Ollama from single source
- ✅ **CLI & Web UI**: Complete tooling for developers and non-technical users
- ✅ **Database Storage**: High-performance SQLite with AgentDB
- ✅ **Export Training Data**: Generate 50K+ fine-tuning examples
- ✅ **Self-Learning** (Beta): AI-powered capsule optimization

## 📦 Quick Start

\`\`\`bash
# Install
git clone https://github.com/Clemens865/context-capsules.git
cd context-capsules
npm install && npm run build

# Start Web UI
npm run web:dev
# Open http://localhost:3000

# Or use CLI
capsule create my-expert.md
capsule deploy my-expert --target claude
\`\`\`

## 📚 Documentation

Full documentation available in [`/docs`](./docs):

- [Implementation Roadmap](./docs/IMPLEMENTATION_ROADMAP.md)
- [Fine-Tuning Strategy](./docs/FINETUNING_STRATEGY.md)
- [Enterprise Architecture](./docs/ENTERPRISE_ARCHITECTURE.md)
- [Self-Learning System](./docs/SELF_LEARNING_ARCHITECTURE.md)
- [Database Sharing Fix](./docs/DATABASE_SHARING_FIX.md)
- [LinkedIn Post](./docs/LINKEDIN_POST.md)

## 🎯 Example Usage

### Create a Capsule

\`\`\`yaml
---
name: customer-support-expert
version: 1.0.0
description: Expert customer support agent
llms: [claude, gpt, ollama]
---

# Customer Support Expert

You are a friendly, empathetic customer support specialist...
\`\`\`

### Deploy Everywhere

\`\`\`bash
capsule import support-expert.md
capsule deploy support-expert --target claude
capsule deploy support-expert --target gpt
capsule deploy support-expert --target ollama
\`\`\`

### Version Control

\`\`\`bash
capsule update support-expert --message "Added greeting examples"
capsule history support-expert
capsule rollback support-expert --version 1.0.0
\`\`\`

## 🏗️ Architecture

\`\`\`
User Interfaces (CLI + Web)
         ↓
  Capsule Manager
         ↓
  Parser → Validator → Storage → Version Control
         ↓
  Adapter Registry
         ↓
  Claude | GPT | Ollama
\`\`\`

## 🧪 Testing

\`\`\`bash
npm test              # Run all tests
npm run typecheck     # Type checking
npm run lint          # Linting
\`\`\`

**Status**: 91% test pass rate (61/67 tests)

## 📈 Roadmap

### ✅ v1.0 (Complete)
- Core CRUD operations
- Version control
- Multi-platform adapters
- CLI and Web UI

### 🚧 v1.1 (In Progress)
- Self-learning agents
- Fine-tuning pipeline
- Vector database connectors

### 🔮 v2.0 (Planned)
- Capsule Marketplace
- Collaborative editing
- Enterprise SSO
- Cloud deployment

### 🚀 v3.0 (Vision)
- AI-generated capsules
- Self-evolving expertise
- Neural evolution

## 🤝 Contributing

Contributions welcome! See areas for contribution:

- 🔌 New platform adapters (Gemini, Mistral)
- 📦 Database connectors (MongoDB, Redis)
- 🧠 ML/RL improvements
- 📚 Documentation
- 🐛 Bug fixes

## 📄 License

MIT License - see [LICENSE](./LICENSE)

## 📞 Contact

- **Issues**: [GitHub Issues](https://github.com/Clemens865/context-capsules/issues)
- **Discussions**: [GitHub Discussions](https://github.com/Clemens865/context-capsules/discussions)

---

**Built with ❤️ by [Clemens Hönig](https://github.com/Clemens865)**

*"The future of AI is modular, version-controlled, and platform-agnostic."*
