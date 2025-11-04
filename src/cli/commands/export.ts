/**
 * CLI command: export
 * Export a capsule to a file
 */
import { Command } from 'commander';
import ora from 'ora';
import chalk from 'chalk';
import * as fs from 'fs/promises';
import * as path from 'path';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { NotFoundError } from '../../utils/errors/index.js';
import { logger } from '../../utils/logger.js';

export function exportCommand(): Command {
  const command = new Command('export');

  command
    .description('Export a capsule to a markdown file')
    .argument('<name-or-id>', 'Capsule name or ID to export')
    .option('-o, --output <path>', 'Output file path (default: <capsule-name>.md)')
    .option('-d, --directory <path>', 'Output directory (default: current directory)')
    .option('--format <format>', 'Export format: markdown, json, yaml', 'markdown')
    .option('--overwrite', 'Overwrite existing file without prompting')
    .action(async (nameOrId: string, options: any) => {
      const spinner = ora('Loading capsule...').start();

      try {
        const manager = new CapsuleManager();
        await manager.init();

        // Get capsule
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

        // Determine output path
        const outputDir = options.directory || process.cwd();
        const defaultFilename = `${capsule.name.replace(/\s+/g, '-').toLowerCase()}.${options.format === 'json' ? 'json' : options.format === 'yaml' ? 'yaml' : 'md'}`;
        const outputPath = options.output
          ? path.resolve(outputDir, options.output)
          : path.resolve(outputDir, defaultFilename);

        // Check if file exists
        try {
          await fs.access(outputPath);
          if (!options.overwrite) {
            const inquirer = (await import('inquirer')).default;
            const answers = await inquirer.prompt([
              {
                type: 'confirm',
                name: 'overwrite',
                message: `File ${chalk.cyan(path.basename(outputPath))} already exists. Overwrite?`,
                default: false
              }
            ]);

            if (!answers.overwrite) {
              logger.warn('Export cancelled');
              await manager.close();
              return;
            }
          }
        } catch {
          // File doesn't exist, continue
        }

        // Export content
        spinner.text = 'Exporting capsule...';
        spinner.start();

        let exportContent: string;

        switch (options.format) {
          case 'json': {
            // Export as JSON
            const jsonData = {
              id: capsule.id,
              name: capsule.name,
              description: capsule.description,
              metadata: capsule.metadata,
              content: capsule.content,
              created_at: capsule.created_at,
              updated_at: capsule.updated_at
            };
            exportContent = JSON.stringify(jsonData, null, 2);
            break;
          }

          case 'yaml': {
            // Export as YAML
            const yaml = await import('yaml');
            const yamlData = {
              id: capsule.id,
              name: capsule.name,
              description: capsule.description,
              metadata: capsule.metadata,
              content: capsule.content,
              created_at: capsule.created_at,
              updated_at: capsule.updated_at
            };
            exportContent = yaml.stringify(yamlData);
            break;
          }

          case 'markdown':
          default: {
            // Export as markdown (default)
            exportContent = await manager.export(capsule.id);
            break;
          }
        }

        // Ensure output directory exists
        await fs.mkdir(path.dirname(outputPath), { recursive: true });

        // Write file
        await fs.writeFile(outputPath, exportContent, 'utf-8');

        spinner.succeed('Capsule exported successfully!');

        logger.info('');
        logger.info(`Capsule:     ${chalk.cyan(capsule.name)}`);
        logger.info(`Format:      ${options.format}`);
        logger.info(`Exported to: ${chalk.green(outputPath)}`);
        logger.info(`Size:        ${exportContent.length} bytes`);
        logger.info('');

        // Show helpful next steps
        logger.info(chalk.gray('Import this capsule later with:'));
        logger.info(chalk.gray(`  capsule import ${path.basename(outputPath)}`));
        logger.info('');

        await manager.close();
      } catch (error) {
        spinner.fail('Failed to export capsule');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
