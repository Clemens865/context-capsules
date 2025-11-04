/**
 * CLI command: delete
 * Delete a capsule
 */
import { Command } from 'commander';
import ora from 'ora';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { NotFoundError } from '../../utils/errors/index.js';
import { logger } from '../../utils/logger.js';

export function deleteCommand(): Command {
  const command = new Command('delete');

  command
    .description('Delete a capsule')
    .argument('<name-or-id>', 'Capsule name or ID to delete')
    .option('--force', 'Skip confirmation prompt')
    .option('--backup', 'Create backup before deleting')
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

        // Show capsule info
        logger.info('');
        logger.info(chalk.bold.red('⚠️  WARNING: You are about to delete:'));
        logger.info('');
        logger.info(`Name:        ${chalk.cyan(capsule.name)}`);
        logger.info(`ID:          ${chalk.gray(capsule.id)}`);
        logger.info(`Version:     ${capsule.metadata.version}`);
        logger.info(`Description: ${capsule.description}`);
        logger.info(`Created:     ${capsule.created_at.toLocaleDateString()}`);
        logger.info('');

        // Create backup if requested
        if (options.backup) {
          spinner.text = 'Creating backup...';
          spinner.start();

          const backupContent = await manager.export(capsule.id);
          const backupName = `${capsule.name.replace(/\s+/g, '-')}_backup_${Date.now()}.md`;

          const fs = await import('fs/promises');
          const path = await import('path');
          const backupPath = path.join(process.cwd(), 'backups');

          await fs.mkdir(backupPath, { recursive: true });
          const fullPath = path.join(backupPath, backupName);
          await fs.writeFile(fullPath, backupContent, 'utf-8');

          spinner.succeed('Backup created');
          logger.info(chalk.gray(`Backup saved to: ${fullPath}`));
          logger.info('');
        }

        // Confirm deletion unless --force
        if (!options.force) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirmDelete',
              message: chalk.red('Are you absolutely sure you want to delete this capsule?'),
              default: false
            }
          ]);

          if (!answers.confirmDelete) {
            logger.warn('Deletion cancelled');
            await manager.close();
            return;
          }
        }

        // Perform deletion
        spinner.text = 'Deleting capsule...';
        spinner.start();

        await manager.delete(capsule.id);

        spinner.succeed(chalk.green('Capsule deleted successfully'));

        logger.info('');
        logger.info(`The capsule "${chalk.cyan(capsule.name)}" has been permanently deleted.`);

        if (options.backup) {
          logger.info('');
          logger.info(chalk.gray('You can restore it from the backup if needed.'));
        }

        logger.info('');

        await manager.close();
      } catch (error) {
        spinner.fail('Failed to delete capsule');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
