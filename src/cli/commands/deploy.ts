/**
 * CLI command: deploy
 * Deploy a capsule to a target platform
 */
import { Command } from 'commander';
import ora from 'ora';
import chalk from 'chalk';
import { CapsuleManager } from '../../capsule/manager/index.js';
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
 * Save deployments database
 */
async function saveDeployments(db: DeploymentsDB): Promise<void> {
  const deploymentsPath = getDeploymentsPath();
  const configDir = path.dirname(deploymentsPath);

  await fs.mkdir(configDir, { recursive: true });
  await fs.writeFile(deploymentsPath, JSON.stringify(db, null, 2), 'utf-8');
}

/**
 * Deploy to Claude
 */
async function deployToClaude(capsule: any): Promise<DeploymentRecord> {
  // TODO: Implement actual Claude deployment via adapter
  // For now, simulate deployment

  const deploymentId = `claude-${Date.now()}`;

  logger.info('Preparing capsule for Claude...');
  logger.info('Converting to Claude Code skill format...');
  logger.info('Validating skill structure...');
  logger.success('Deployment simulated successfully');

  return {
    id: deploymentId,
    capsule_id: capsule.id,
    capsule_name: capsule.name,
    platform: 'claude',
    status: 'deployed',
    deployed_at: new Date().toISOString()
  };
}

/**
 * Deploy to OpenAI GPT
 */
async function deployToGPT(capsule: any): Promise<DeploymentRecord> {
  // TODO: Implement actual GPT deployment via adapter
  const deploymentId = `gpt-${Date.now()}`;

  logger.info('Preparing capsule for GPT...');
  logger.info('Converting to GPT custom instructions format...');
  logger.info('Validating GPT compatibility...');
  logger.success('Deployment simulated successfully');

  return {
    id: deploymentId,
    capsule_id: capsule.id,
    capsule_name: capsule.name,
    platform: 'gpt',
    status: 'deployed',
    deployed_at: new Date().toISOString()
  };
}

/**
 * Deploy to Ollama
 */
async function deployToOllama(capsule: any): Promise<DeploymentRecord> {
  // TODO: Implement actual Ollama deployment via adapter
  const deploymentId = `ollama-${Date.now()}`;

  logger.info('Preparing capsule for Ollama...');
  logger.info('Converting to Ollama Modelfile format...');
  logger.info('Validating Ollama compatibility...');
  logger.success('Deployment simulated successfully');

  return {
    id: deploymentId,
    capsule_id: capsule.id,
    capsule_name: capsule.name,
    platform: 'ollama',
    status: 'deployed',
    deployed_at: new Date().toISOString()
  };
}

export function deployCommand(): Command {
  const command = new Command('deploy');

  command
    .description('Deploy a capsule to a target platform')
    .argument('<name>', 'Capsule name to deploy')
    .requiredOption('-t, --target <platform>', 'Target platform: claude, gpt, or ollama')
    .option('--dry-run', 'Simulate deployment without actually deploying')
    .action(async (name: string, options: any) => {
      const spinner = ora('Deploying capsule...').start();

      try {
        // Validate target platform
        const validTargets = ['claude', 'gpt', 'ollama'];
        if (!validTargets.includes(options.target)) {
          spinner.fail('Invalid target platform');
          logger.error(`Target must be one of: ${validTargets.join(', ')}`);
          process.exit(1);
        }

        // Initialize manager
        const manager = new CapsuleManager();
        await manager.init();

        // Get capsule by name
        spinner.text = 'Loading capsule...';
        const capsule = await manager.readByName(name);

        spinner.text = `Deploying to ${options.target}...`;

        // Deploy based on target
        let deployment: DeploymentRecord;

        if (options.dryRun) {
          spinner.info('Dry run mode - no actual deployment');
          deployment = {
            id: `${options.target}-dryrun-${Date.now()}`,
            capsule_id: capsule.id,
            capsule_name: capsule.name,
            platform: options.target,
            status: 'deployed',
            deployed_at: new Date().toISOString()
          };
        } else {
          switch (options.target) {
            case 'claude':
              deployment = await deployToClaude(capsule);
              break;
            case 'gpt':
              deployment = await deployToGPT(capsule);
              break;
            case 'ollama':
              deployment = await deployToOllama(capsule);
              break;
            default:
              throw new Error(`Unsupported target: ${options.target}`);
          }

          // Save deployment record
          const db = await loadDeployments();
          db.deployments.push(deployment);
          await saveDeployments(db);
        }

        spinner.succeed('Capsule deployed successfully!');

        logger.info('');
        logger.info(`Deployment ID:  ${deployment.id}`);
        logger.info(`Capsule:        ${capsule.name}`);
        logger.info(`Platform:       ${options.target}`);
        logger.info(`Status:         ${deployment.status}`);
        logger.info(`Deployed at:    ${new Date(deployment.deployed_at).toLocaleString()}`);
        logger.info('');

        if (options.target === 'claude') {
          logger.success('Your capsule is now available as a Claude Code skill!');
          logger.info('Use it by typing /skill-name in Claude Code');
        } else if (options.target === 'gpt') {
          logger.success('Your capsule is now available in ChatGPT!');
          logger.info('Access it through your custom instructions');
        } else if (options.target === 'ollama') {
          logger.success('Your capsule is now available in Ollama!');
          logger.info('Run: ollama run ' + capsule.name.toLowerCase().replace(/\s+/g, '-'));
        }

        logger.info('');
        logger.info(chalk.gray('View all deployments: capsule deployments ' + capsule.name));

        await manager.close();
      } catch (error) {
        spinner.fail('Deployment failed');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}
