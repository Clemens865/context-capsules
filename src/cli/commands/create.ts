/**
 * CLI command: create
 * Create a new capsule from a markdown file
 */
import { Command } from 'commander';
import ora from 'ora';
import * as fs from 'fs/promises';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { logger } from '../../utils/logger.js';

export function createCommand(): Command {
  const command = new Command('create');

  command
    .description('Create a new capsule from a markdown file')
    .argument('<file>', 'Path to markdown file with YAML frontmatter')
    .option('--skip-validation', 'Skip validation checks')
    .action(async (file: string, options: any) => {
      const spinner = ora('Creating capsule...').start();

      try {
        // Read file content
        const content = await fs.readFile(file, 'utf-8');

        // Initialize manager
        const manager = new CapsuleManager();
        await manager.init();

        // Create capsule
        const capsule = await manager.create(content, {
          skipValidation: options.skipValidation,
        });

        spinner.succeed('Capsule created successfully!');

        logger.info('');
        logger.info(`ID:          ${capsule.id}`);
        logger.info(`Name:        ${capsule.name}`);
        logger.info(`Version:     ${capsule.metadata.version}`);
        logger.info(`Description: ${capsule.description}`);

        if (capsule.metadata.author) {
          logger.info(`Author:      ${capsule.metadata.author}`);
        }

        if (capsule.metadata.tags && capsule.metadata.tags.length > 0) {
          logger.info(`Tags:        ${capsule.metadata.tags.join(', ')}`);
        }

        logger.info('');
        logger.success('You can now deploy this capsule with: capsule deploy ' + capsule.name);

        await manager.close();
      } catch (error) {
        spinner.fail('Failed to create capsule');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
