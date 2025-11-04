/**
 * CLI command: info
 * Show detailed information about a capsule
 */
import { Command } from 'commander';
import chalk from 'chalk';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { NotFoundError } from '../../utils/errors/index.js';
import { logger } from '../../utils/logger.js';

export function infoCommand(): Command {
  const command = new Command('info');

  command
    .description('Show detailed information about a capsule')
    .argument('<name-or-id>', 'Capsule name or ID')
    .option('--json', 'Output as JSON')
    .option('--content', 'Include full content')
    .action(async (nameOrId: string, options: any) => {
      try {
        const manager = new CapsuleManager();
        await manager.init();

        // Try by name first, then by ID
        let capsule;
        try {
          capsule = await manager.readByName(nameOrId);
        } catch (err) {
          if (err instanceof NotFoundError) {
            capsule = await manager.read(nameOrId);
          } else {
            throw err;
          }
        }

        if (options.json) {
          console.log(JSON.stringify(capsule, null, 2));
          await manager.close();
          return;
        }

        console.log('');
        console.log(chalk.bold.cyan('Capsule Information'));
        console.log(chalk.gray('═'.repeat(50)));
        console.log('');

        console.log(chalk.bold('Basic Info:'));
        console.log(`  Name:        ${chalk.cyan(capsule.name)}`);
        console.log(`  ID:          ${chalk.gray(capsule.id)}`);
        console.log(`  Version:     ${capsule.metadata.version}`);
        console.log(`  Description: ${capsule.description}`);
        console.log('');

        if (capsule.metadata.author) {
          console.log(chalk.bold('Author:'));
          console.log(`  ${capsule.metadata.author}`);
          console.log('');
        }

        if (capsule.metadata.tags && capsule.metadata.tags.length > 0) {
          console.log(chalk.bold('Tags:'));
          console.log(`  ${capsule.metadata.tags.map(t => chalk.blue(t)).join(', ')}`);
          console.log('');
        }

        if (capsule.metadata.category) {
          console.log(chalk.bold('Category:'));
          console.log(`  ${capsule.metadata.category}`);
          console.log('');
        }

        if (capsule.metadata.llms && capsule.metadata.llms.length > 0) {
          console.log(chalk.bold('LLM Platforms:'));
          console.log(`  ${capsule.metadata.llms.join(', ')}`);
          console.log('');
        }

        console.log(chalk.bold('Timestamps:'));
        console.log(`  Created:     ${capsule.created_at.toLocaleString()}`);
        console.log(`  Updated:     ${capsule.updated_at.toLocaleString()}`);
        console.log('');

        // Parse content to get just the markdown (without frontmatter)
        const contentLines = capsule.content.split('\n');
        const preview = contentLines.slice(0, 10).join('\n');

        console.log(chalk.bold('Content Preview:'));
        console.log(chalk.gray(preview));

        if (contentLines.length > 10 && !options.content) {
          console.log(chalk.gray(`  ... (${contentLines.length - 10} more lines)`));
          console.log(chalk.gray('  Use --content flag to see full content'));
        } else if (options.content && contentLines.length > 10) {
          console.log(chalk.gray(contentLines.slice(10).join('\n')));
        }

        console.log('');
        console.log(chalk.gray('═'.repeat(50)));
        logger.info(`Content size: ${capsule.content.length} characters`);
        console.log('');

        await manager.close();
      } catch (error) {
        logger.error('Failed to retrieve capsule info');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
