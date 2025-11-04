/**
 * CLI command: update
 * Update an existing capsule
 */
import { Command } from 'commander';
import ora from 'ora';
import inquirer from 'inquirer';
import chalk from 'chalk';
import * as fs from 'fs/promises';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { NotFoundError } from '../../utils/errors/index.js';
import { logger } from '../../utils/logger.js';

export function updateCommand(): Command {
  const command = new Command('update');

  command
    .description('Update an existing capsule')
    .argument('<name-or-id>', 'Capsule name or ID to update')
    .option('-f, --file <path>', 'Path to updated markdown file')
    .option('--skip-validation', 'Skip validation checks')
    .option('--message <msg>', 'Version message for update')
    .option('-i, --interactive', 'Interactive mode to edit metadata')
    .action(async (nameOrId: string, options: any) => {
      const spinner = ora('Loading capsule...').start();

      try {
        const manager = new CapsuleManager();
        await manager.init();

        // Get existing capsule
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

        spinner.succeed('Capsule loaded');

        let updatedContent: string;

        if (options.file) {
          // Update from file
          spinner.text = 'Reading updated content...';
          spinner.start();
          updatedContent = await fs.readFile(options.file, 'utf-8');
          spinner.succeed('Content loaded');
        } else if (options.interactive) {
          // Interactive update
          spinner.stop();

          logger.info('');
          logger.info(chalk.bold('Current Capsule Information:'));
          logger.info(`Name:        ${chalk.cyan(capsule.name)}`);
          logger.info(`Description: ${capsule.description}`);
          logger.info(`Version:     ${capsule.metadata.version}`);
          logger.info('');

          const answers = await inquirer.prompt([
            {
              type: 'input',
              name: 'description',
              message: 'New description (leave empty to keep current):',
              default: capsule.description
            },
            {
              type: 'input',
              name: 'version',
              message: 'New version (leave empty to auto-increment):',
              default: capsule.metadata.version
            },
            {
              type: 'input',
              name: 'tags',
              message: 'Tags (comma-separated):',
              default: capsule.metadata.tags?.join(', ') || ''
            },
            {
              type: 'input',
              name: 'author',
              message: 'Author:',
              default: capsule.metadata.author || ''
            },
            {
              type: 'confirm',
              name: 'editContent',
              message: 'Would you like to provide a new content file?',
              default: false
            }
          ]);

          if (answers.editContent) {
            const fileAnswer = await inquirer.prompt([
              {
                type: 'input',
                name: 'filePath',
                message: 'Path to updated markdown file:',
                validate: async (input: string) => {
                  try {
                    await fs.access(input);
                    return true;
                  } catch {
                    return 'File not found';
                  }
                }
              }
            ]);

            updatedContent = await fs.readFile(fileAnswer.filePath, 'utf-8');
          } else {
            // Build updated content from existing with new metadata
            const lines = capsule.content.split('\n');
            const frontmatterEnd = lines.findIndex((line, idx) => idx > 0 && line === '---');

            if (frontmatterEnd === -1) {
              throw new Error('Invalid capsule content: no frontmatter found');
            }

            // Extract content without frontmatter
            const contentBody = lines.slice(frontmatterEnd + 1).join('\n');

            // Build new frontmatter
            const tags = answers.tags
              ? answers.tags.split(',').map((t: string) => t.trim()).filter(Boolean)
              : capsule.metadata.tags;

            const newMetadata = {
              ...capsule.metadata,
              description: answers.description || capsule.description,
              version: answers.version || capsule.metadata.version,
              tags,
              author: answers.author || capsule.metadata.author,
              updated: new Date()
            };

            // Rebuild content
            updatedContent = `---\n`;
            updatedContent += `version: "${newMetadata.version}"\n`;
            updatedContent += `name: "${capsule.name}"\n`;
            updatedContent += `description: "${newMetadata.description}"\n`;
            if (newMetadata.author) {
              updatedContent += `author: "${newMetadata.author}"\n`;
            }
            updatedContent += `created: ${newMetadata.created.toISOString()}\n`;
            updatedContent += `updated: ${new Date().toISOString()}\n`;
            updatedContent += `capsule_version: "${newMetadata.capsule_version}"\n`;
            if (newMetadata.tags && newMetadata.tags.length > 0) {
              updatedContent += `tags:\n`;
              newMetadata.tags.forEach((tag: string) => {
                updatedContent += `  - ${tag}\n`;
              });
            }
            updatedContent += `---\n`;
            updatedContent += contentBody;
          }
        } else {
          spinner.fail('No update method specified');
          logger.error('Please specify --file <path> or use --interactive mode');
          logger.info('');
          logger.info('Examples:');
          logger.info(`  capsule update "${capsule.name}" --file updated.md`);
          logger.info(`  capsule update "${capsule.name}" --interactive`);
          await manager.close();
          process.exit(1);
        }

        // Perform update
        spinner.text = 'Updating capsule...';
        spinner.start();

        const updated = await manager.update(capsule.id, updatedContent, {
          skipValidation: options.skipValidation,
          versionMessage: options.message || 'Updated via CLI'
        });

        spinner.succeed('Capsule updated successfully!');

        logger.info('');
        logger.info(`ID:          ${updated.id}`);
        logger.info(`Name:        ${updated.name}`);
        logger.info(`Version:     ${updated.metadata.version}`);
        logger.info(`Description: ${updated.description}`);
        logger.info(`Updated:     ${updated.updated_at.toLocaleString()}`);
        logger.info('');
        logger.success('Your capsule has been updated successfully!');

        await manager.close();
      } catch (error) {
        spinner.fail('Failed to update capsule');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
