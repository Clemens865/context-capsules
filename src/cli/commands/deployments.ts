/**
 * CLI command: deployments
 * List all deployments for a capsule
 */
import { Command } from 'commander';
import chalk from 'chalk';
import { logger } from '../../utils/logger.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

interface DeploymentRecord {
  id: string;
  capsule_id: string;
  capsule_name: string;
  platform: 'claude' | 'gpt' | 'ollama';
  status: 'deployed' | 'failed';
  deployed_at: string;
  error?: string;
}

interface DeploymentsDB {
  deployments: DeploymentRecord[];
}

/**
 * Get deployments database path
 */
function getDeploymentsPath(): string {
  const configDir = path.join(os.homedir(), '.capsule');
  return path.join(configDir, 'deployments.json');
}

/**
 * Load deployments database
 */
async function loadDeployments(): Promise<DeploymentsDB> {
  try {
    const deploymentsPath = getDeploymentsPath();
    const data = await fs.readFile(deploymentsPath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    return { deployments: [] };
  }
}

/**
 * Format deployment status with color
 */
function formatStatus(status: string): string {
  switch (status) {
    case 'deployed':
      return chalk.green('✓ deployed');
    case 'failed':
      return chalk.red('✗ failed');
    default:
      return chalk.gray(status);
  }
}

/**
 * Format platform with icon
 */
function formatPlatform(platform: string): string {
  switch (platform) {
    case 'claude':
      return chalk.blue('🤖 Claude');
    case 'gpt':
      return chalk.cyan('🧠 GPT');
    case 'ollama':
      return chalk.magenta('🦙 Ollama');
    default:
      return platform;
  }
}

/**
 * Format relative time
 */
function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}

export function deploymentsCommand(): Command {
  const command = new Command('deployments');

  command
    .description('List all deployments for a capsule')
    .argument('<name>', 'Capsule name')
    .option('-a, --all', 'Show deployments for all capsules')
    .option('--json', 'Output as JSON')
    .action(async (name: string, options: any) => {
      try {
        // Load deployments database
        const db = await loadDeployments();

        // Filter deployments
        let deployments = db.deployments;

        if (!options.all) {
          deployments = deployments.filter(d => d.capsule_name === name);
        }

        // Sort by date (newest first)
        deployments.sort((a, b) =>
          new Date(b.deployed_at).getTime() - new Date(a.deployed_at).getTime()
        );

        if (deployments.length === 0) {
          if (options.all) {
            logger.warn('No deployments found');
          } else {
            logger.warn(`No deployments found for capsule: ${name}`);
          }
          logger.info('');
          logger.info('Deploy a capsule with:');
          logger.info(`  capsule deploy "${name}" --target claude`);
          return;
        }

        // JSON output
        if (options.json) {
          console.log(JSON.stringify(deployments, null, 2));
          return;
        }

        // Pretty output
        logger.info('');
        if (options.all) {
          logger.info(chalk.bold('All Deployments'));
        } else {
          logger.info(chalk.bold(`Deployments for: ${chalk.cyan(name)}`));
        }
        logger.info('');

        // Group by capsule if showing all
        if (options.all) {
          const grouped = deployments.reduce((acc, d) => {
            if (!acc[d.capsule_name]) {
              acc[d.capsule_name] = [];
            }
            acc[d.capsule_name].push(d);
            return acc;
          }, {} as Record<string, DeploymentRecord[]>);

          for (const [capsuleName, capsuleDeployments] of Object.entries(grouped)) {
            logger.info(chalk.bold.cyan(`${capsuleName}:`));
            capsuleDeployments.forEach(d => {
              logger.info(
                `  ${formatPlatform(d.platform).padEnd(20)} ${formatStatus(d.status).padEnd(20)} ${chalk.gray(formatRelativeTime(d.deployed_at))}`
              );
            });
            logger.info('');
          }
        } else {
          // Table-like output for single capsule
          const maxPlatformLen = Math.max(
            ...deployments.map(d => formatPlatform(d.platform).length),
            10
          );

          deployments.forEach((d, index) => {
            const platformStr = formatPlatform(d.platform);
            const statusStr = formatStatus(d.status);
            const timeStr = formatRelativeTime(d.deployed_at);
            const idStr = chalk.gray(`(${d.id})`);

            logger.info(
              `${platformStr.padEnd(maxPlatformLen + 5)} ${statusStr.padEnd(25)} ${chalk.gray(timeStr)}`
            );

            if (d.error) {
              logger.info(chalk.gray(`  └─ Error: ${d.error}`));
            }

            logger.info(chalk.gray(`  └─ ${idStr}`));

            if (index < deployments.length - 1) {
              logger.info('');
            }
          });
        }

        logger.info('');
        logger.info(chalk.gray(`Total: ${deployments.length} deployment${deployments.length !== 1 ? 's' : ''}`));
        logger.info('');

        // Show helpful commands
        if (!options.all) {
          logger.info(chalk.gray('Deploy to another platform:'));
          logger.info(chalk.gray(`  capsule deploy "${name}" --target <claude|gpt|ollama>`));
        }

      } catch (error) {
        logger.error('Failed to list deployments');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
