/**
 * CLI command: import
 * Import a capsule from a file
 */
import { Command } from 'commander';
import ora from 'ora';
import inquirer from 'inquirer';
import chalk from 'chalk';
import * as fs from 'fs/promises';
import * as path from 'path';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { logger } from '../../utils/logger.js';

export function importCommand(): Command {
  const command = new Command('import');

  command
    .description('Import a capsule from a file')
    .argument('<file>', 'Path to file to import')
    .option('--overwrite', 'Overwrite if capsule already exists')
    .option('--skip-validation', 'Skip validation checks')
    .option('--format <format>', 'Input format: auto, markdown, json, yaml', 'auto')
    .option('--dry-run', 'Validate import without actually importing')
    .action(async (file: string, options: any) => {
      const spinner = ora('Reading file...').start();

      try {
        // Read file
        const filePath = path.resolve(process.cwd(), file);
        const fileContent = await fs.readFile(filePath, 'utf-8');

        spinner.succeed('File loaded');

        const manager = new CapsuleManager();
        await manager.init();

        // Determine format
        let format = options.format;
        if (format === 'auto') {
          const ext = path.extname(filePath).toLowerCase();
          if (ext === '.json') {
            format = 'json';
          } else if (ext === '.yaml' || ext === '.yml') {
            format = 'yaml';
          } else {
            format = 'markdown';
          }
        }

        // Parse content based on format
        spinner.text = 'Parsing content...';
        spinner.start();

        let capsuleContent: string;

        switch (format) {
          case 'json': {
            // Parse JSON and extract content
            const jsonData = JSON.parse(fileContent);
            if (jsonData.content) {
              capsuleContent = jsonData.content;
            } else {
              throw new Error('Invalid JSON format: missing "content" field');
            }
            break;
          }

          case 'yaml': {
            // Parse YAML and extract content
            const yaml = await import('yaml');
            const yamlData = yaml.parse(fileContent);
            if (yamlData.content) {
              capsuleContent = yamlData.content;
            } else {
              throw new Error('Invalid YAML format: missing "content" field');
            }
            break;
          }

          case 'markdown':
          default: {
            // Use content as-is
            capsuleContent = fileContent;
            break;
          }
        }

        // Validate content
        spinner.text = 'Validating capsule...';
        const validationResult = await manager.validate(capsuleContent);

        if (!validationResult.valid) {
          spinner.fail('Validation failed');
          logger.error('The capsule content is invalid:');
          logger.info('');
          validationResult.errors?.forEach(err => {
            logger.error(`  - ${err.message}`);
          });
          logger.info('');
          logger.info('Use --skip-validation to bypass validation checks.');
          await manager.close();
          process.exit(1);
        }

        spinner.succeed('Validation passed');

        // Show capsule info
        const parsed = validationResult.parsed!;
        logger.info('');
        logger.info(chalk.bold('Capsule Information:'));
        logger.info(`Name:        ${chalk.cyan(parsed.metadata.name)}`);
        logger.info(`Version:     ${parsed.metadata.version}`);
        logger.info(`Description: ${parsed.metadata.description}`);
        if (parsed.metadata.author) {
          logger.info(`Author:      ${parsed.metadata.author}`);
        }
        if (parsed.metadata.tags && parsed.metadata.tags.length > 0) {
          logger.info(`Tags:        ${parsed.metadata.tags.join(', ')}`);
        }
        logger.info('');

        // Check if capsule already exists
        const existing = await manager
          .readByName(parsed.metadata.name)
          .catch(() => null);

        if (existing && !options.overwrite) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'overwrite',
              message: `Capsule "${chalk.cyan(parsed.metadata.name)}" already exists. Overwrite?`,
              default: false
            }
          ]);

          if (!answers.overwrite) {
            logger.warn('Import cancelled');
            await manager.close();
            return;
          }
          options.overwrite = true;
        }

        // Dry run mode
        if (options.dryRun) {
          logger.info(chalk.yellow('Dry run mode - no actual import performed'));
          logger.info('');
          logger.info('The capsule is valid and ready to import.');
          logger.info('');
          logger.info('To import for real, run:');
          logger.info(`  capsule import ${file}`);
          await manager.close();
          return;
        }

        // Perform import
        spinner.text = existing ? 'Updating capsule...' : 'Importing capsule...';
        spinner.start();

        const capsule = await manager.import(capsuleContent, {
          overwrite: options.overwrite,
          skipValidation: options.skipValidation
        });

        spinner.succeed(existing ? 'Capsule updated!' : 'Capsule imported successfully!');

        logger.info('');
        logger.info(`ID:          ${capsule.id}`);
        logger.info(`Name:        ${capsule.name}`);
        logger.info(`Version:     ${capsule.metadata.version}`);
        logger.info(`Description: ${capsule.description}`);
        logger.info('');

        logger.success(existing
          ? 'Your capsule has been updated successfully!'
          : 'Your capsule has been imported successfully!'
        );

        logger.info('');
        logger.info('Next steps:');
        logger.info(`  - View details: ${chalk.cyan(`capsule info "${capsule.name}"`)}`);
        logger.info(`  - Deploy: ${chalk.cyan(`capsule deploy "${capsule.name}" --target claude`)}`);
        logger.info('');

        await manager.close();
      } catch (error) {
        spinner.fail('Failed to import capsule');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
