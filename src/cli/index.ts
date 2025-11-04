#!/usr/bin/env node
/**
 * Context Capsules CLI
 * Main entry point for command-line interface
 */
import { Command } from 'commander';
import { createCommand } from './commands/create.js';
import { listCommand } from './commands/list.js';
import { infoCommand } from './commands/info.js';
import { deployCommand } from './commands/deploy.js';
import { deploymentsCommand } from './commands/deployments.js';
import { configCommand } from './commands/config.js';
import { updateCommand } from './commands/update.js';
import { deleteCommand } from './commands/delete.js';
import { exportCommand } from './commands/export.js';
import { importCommand } from './commands/import.js';
import { versionCommand } from './commands/version.js';
import chalk from 'chalk';

const program = new Command();

program
  .name('capsule')
  .description('Context Capsules - Portable AI expertise that works everywhere')
  .version('0.1.0');

// Add commands
program.addCommand(createCommand());
program.addCommand(listCommand());
program.addCommand(infoCommand());
program.addCommand(deployCommand());
program.addCommand(deploymentsCommand());
program.addCommand(configCommand());
program.addCommand(updateCommand());
program.addCommand(deleteCommand());
program.addCommand(exportCommand());
program.addCommand(importCommand());
program.addCommand(versionCommand());

// Help text customization
program.addHelpText('after', `
${chalk.bold('Examples:')}
  ${chalk.gray('# Create a new capsule')}
  $ capsule create my-expertise.md

  ${chalk.gray('# List all capsules')}
  $ capsule list

  ${chalk.gray('# Show capsule details')}
  $ capsule info "Python Expert"

  ${chalk.gray('# Update a capsule')}
  $ capsule update "Python Expert" --file updated.md

  ${chalk.gray('# Export to file')}
  $ capsule export "Python Expert" -o export.md

  ${chalk.gray('# Import from file')}
  $ capsule import export.md

  ${chalk.gray('# Deploy to platform')}
  $ capsule deploy "Python Expert" --target claude

  ${chalk.gray('# Bump version')}
  $ capsule version "Python Expert" bump --patch

${chalk.bold('Commands:')}
  create      Create a new capsule from markdown file
  list        List all capsules with optional filtering
  info        Show detailed information about a capsule
  update      Update an existing capsule
  delete      Delete a capsule (with optional backup)
  export      Export capsule to file (markdown, json, yaml)
  import      Import capsule from file
  deploy      Deploy capsule to a platform (claude, gpt, ollama)
  deployments List all deployments for a capsule
  config      Manage configuration and API keys
  version     Manage capsule versions

${chalk.bold('Documentation:')}
  Visit ${chalk.cyan('https://github.com/clemens/context-capsules')} for full documentation

${chalk.bold('Quick Start:')}
  1. Create a markdown file with YAML frontmatter
  2. Run: capsule create <file>
  3. Deploy: capsule deploy <name> --target claude
  4. Manage: Use update, export, import commands

${chalk.gray('Status: 🟡 MVP Development - Core Engine Sprint')}
`);

// Error handling
program.exitOverride();

try {
  program.parse();
} catch (error) {
  if (error instanceof Error && error.message.includes('commander')) {
    // Commander errors are already handled
    process.exit(1);
  } else {
    console.error(chalk.red('Fatal error:'), error);
    process.exit(1);
  }
}
