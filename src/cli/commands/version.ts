/**
 * CLI command: version
 * Manage capsule versions
 */
import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { CapsuleManager } from '../../capsule/manager/index.js';
import { NotFoundError } from '../../utils/errors/index.js';
import { logger } from '../../utils/logger.js';

export function versionCommand(): Command {
  const command = new Command('version');

  command
    .description('Manage capsule versions')
    .argument('<name-or-id>', 'Capsule name or ID');

  // List versions subcommand
  const listCmd = new Command('list')
    .description('List all versions of a capsule')
    .action(async () => {
      logger.info(chalk.yellow('Version control coming soon!'));
      logger.info('');
      logger.info('This feature will allow you to:');
      logger.info('  - Track all changes to your capsules');
      logger.info('  - View version history');
      logger.info('  - Rollback to previous versions');
      logger.info('  - Compare versions with diffs');
      logger.info('');
      logger.info(chalk.gray('Expected in next release'));
    });

  // Show version subcommand
  const showCmd = new Command('show')
    .description('Show details of a specific version')
    .argument('<version>', 'Version identifier')
    .action(async (version: string) => {
      logger.info(chalk.yellow('Version control coming soon!'));
      logger.info('');
      logger.info(`You will be able to view version: ${chalk.cyan(version)}`);
    });

  // Diff versions subcommand
  const diffCmd = new Command('diff')
    .description('Show differences between versions')
    .argument('<version1>', 'First version')
    .argument('<version2>', 'Second version')
    .option('--content-only', 'Show only content differences')
    .option('--metadata-only', 'Show only metadata differences')
    .action(async (version1: string, version2: string, options: any) => {
      logger.info(chalk.yellow('Version control coming soon!'));
      logger.info('');
      logger.info(`You will be able to compare ${chalk.cyan(version1)} with ${chalk.cyan(version2)}`);
    });

  // Rollback subcommand
  const rollbackCmd = new Command('rollback')
    .description('Rollback to a previous version')
    .argument('<version>', 'Version to rollback to')
    .option('--force', 'Skip confirmation')
    .action(async (version: string, options: any) => {
      logger.info(chalk.yellow('Version control coming soon!'));
      logger.info('');
      logger.info(`You will be able to rollback to version: ${chalk.cyan(version)}`);
    });

  // Bump version subcommand
  const bumpCmd = new Command('bump')
    .description('Increment version number')
    .option('--major', 'Bump major version (x.0.0)')
    .option('--minor', 'Bump minor version (0.x.0)')
    .option('--patch', 'Bump patch version (0.0.x)')
    .option('--message <msg>', 'Version message')
    .action(async (options: any) => {
      try {
        const manager = new CapsuleManager();
        await manager.init();

        // Get capsule name from parent command
        const parentOpts = command.opts();
        const nameOrId = command.args[0];

        if (!nameOrId) {
          logger.error('Capsule name or ID is required');
          process.exit(1);
        }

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

        // Parse current version
        const versionParts = capsule.metadata.version.split('.');
        if (versionParts.length !== 3) {
          logger.error('Invalid version format. Expected semver (x.y.z)');
          await manager.close();
          process.exit(1);
        }

        let [major, minor, patch] = versionParts.map(Number);

        // Determine bump type
        if (options.major) {
          major++;
          minor = 0;
          patch = 0;
        } else if (options.minor) {
          minor++;
          patch = 0;
        } else if (options.patch) {
          patch++;
        } else {
          // Ask user
          const answers = await inquirer.prompt([
            {
              type: 'list',
              name: 'bumpType',
              message: 'Select version bump type:',
              choices: [
                { name: `Major (${major}.${minor}.${patch} → ${major + 1}.0.0)`, value: 'major' },
                { name: `Minor (${major}.${minor}.${patch} → ${major}.${minor + 1}.0)`, value: 'minor' },
                { name: `Patch (${major}.${minor}.${patch} → ${major}.${minor}.${patch + 1})`, value: 'patch' }
              ]
            }
          ]);

          if (answers.bumpType === 'major') {
            major++;
            minor = 0;
            patch = 0;
          } else if (answers.bumpType === 'minor') {
            minor++;
            patch = 0;
          } else {
            patch++;
          }
        }

        const newVersion = `${major}.${minor}.${patch}`;

        // Update capsule with new version
        const lines = capsule.content.split('\n');
        const updatedLines = lines.map(line => {
          if (line.startsWith('version:')) {
            return `version: "${newVersion}"`;
          }
          if (line.startsWith('updated:')) {
            return `updated: ${new Date().toISOString()}`;
          }
          return line;
        });

        const updatedContent = updatedLines.join('\n');

        const updated = await manager.update(capsule.id, updatedContent, {
          versionMessage: options.message || `Bump version to ${newVersion}`
        });

        logger.success(`Version bumped: ${capsule.metadata.version} → ${newVersion}`);
        logger.info('');
        logger.info(`Capsule: ${chalk.cyan(updated.name)}`);
        logger.info(`New version: ${chalk.green(newVersion)}`);
        logger.info('');

        await manager.close();
      } catch (error) {
        logger.error('Failed to bump version');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  command.addCommand(listCmd);
  command.addCommand(showCmd);
  command.addCommand(diffCmd);
  command.addCommand(rollbackCmd);
  command.addCommand(bumpCmd);

  // Default action (show current version)
  command.action(async (nameOrId: string, options: any) => {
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

      logger.info('');
      logger.info(chalk.bold('Capsule Version Information'));
      logger.info('');
      logger.info(`Name:             ${chalk.cyan(capsule.name)}`);
      logger.info(`Current Version:  ${chalk.green(capsule.metadata.version)}`);
      logger.info(`Created:          ${capsule.created_at.toLocaleString()}`);
      logger.info(`Last Updated:     ${capsule.updated_at.toLocaleString()}`);
      logger.info('');

      logger.info(chalk.bold('Available Commands:'));
      logger.info('  version bump       - Increment version number');
      logger.info('  version list       - List all versions (coming soon)');
      logger.info('  version diff       - Compare versions (coming soon)');
      logger.info('  version rollback   - Restore previous version (coming soon)');
      logger.info('');

      await manager.close();
    } catch (error) {
      logger.error('Failed to get version info');
      logger.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    }
  });

  return command;
}
