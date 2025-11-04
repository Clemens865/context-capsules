/**
 * CLI command: list
 * List all capsules
 */
import { Command } from 'commander';
import chalk from 'chalk';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { logger } from '../../utils/logger.js';

export function listCommand(): Command {
  const command = new Command('list');

  command
    .description('List all capsules')
    .option('-v, --verbose', 'Show detailed information')
    .option('--json', 'Output as JSON')
    .option('-s, --search <term>', 'Search term to filter results')
    .option('-l, --limit <number>', 'Maximum number of results', parseInt)
    .action(async (options: any) => {
      try {
        const manager = new CapsuleManager();
        await manager.init();

        const capsules = await manager.list({
          search: options.search,
          limit: options.limit,
        });

        if (capsules.length === 0) {
          logger.info('No capsules found. Create one with: capsule create <file>');
          await manager.close();
          return;
        }

        if (options.json) {
          console.log(JSON.stringify(capsules, null, 2));
          await manager.close();
          return;
        }

        logger.info(`\nFound ${capsules.length} capsule${capsules.length === 1 ? '' : 's'}:\n`);

        for (const capsule of capsules) {
          console.log(chalk.bold(chalk.cyan(capsule.name)) + chalk.gray(` (${capsule.metadata.version})`));
          console.log(chalk.gray(`  ID: ${capsule.id}`));

          if (options.verbose) {
            console.log(`  ${capsule.description}`);
            if (capsule.metadata.tags && capsule.metadata.tags.length > 0) {
              console.log(chalk.gray(`  Tags: ${capsule.metadata.tags.join(', ')}`));
            }
          } else {
            // Truncate description for non-verbose mode
            const desc = capsule.description.length > 80
              ? capsule.description.substring(0, 77) + '...'
              : capsule.description;
            console.log(`  ${desc}`);
          }

          console.log(chalk.gray(`  Created: ${capsule.created_at.toLocaleDateString()}`));
          console.log('');
        }

        logger.info('Use "capsule info <name>" for detailed information about a specific capsule\n');
        await manager.close();
      } catch (error) {
        logger.error('Failed to list capsules');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
