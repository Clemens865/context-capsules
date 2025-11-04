/**
 * CLI command: config
 * Configuration management for API keys and settings
 */
import { Command } from 'commander';
import chalk from 'chalk';
import { logger } from '../../utils/logger.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

interface ConfigData {
  api_keys?: {
    anthropic?: string;
    openai?: string;
    [key: string]: string | undefined;
  };
  settings?: {
    [key: string]: any;
  };
}

/**
 * Get config file path
 */
function getConfigPath(): string {
  const configDir = path.join(os.homedir(), '.capsule');
  return path.join(configDir, 'config.json');
}

/**
 * Load configuration
 */
async function loadConfig(): Promise<ConfigData> {
  try {
    const configPath = getConfigPath();
    const data = await fs.readFile(configPath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    return {
      api_keys: {},
      settings: {}
    };
  }
}

/**
 * Save configuration
 */
async function saveConfig(config: ConfigData): Promise<void> {
  const configPath = getConfigPath();
  const configDir = path.dirname(configPath);

  await fs.mkdir(configDir, { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

/**
 * Set configuration value
 */
async function setConfig(key: string, value: string): Promise<void> {
  const config = await loadConfig();

  // Handle nested keys like "anthropic.api_key"
  if (key.includes('.')) {
    const parts = key.split('.');
    const category = parts[0];
    const subkey = parts.slice(1).join('.');

    if (category === 'api_keys' || category === 'settings') {
      if (!config[category]) {
        config[category] = {};
      }

      // Special handling for API keys
      if (category === 'api_keys') {
        // Map common keys to standard format
        const keyMapping: Record<string, string> = {
          'anthropic.api_key': 'anthropic',
          'anthropic': 'anthropic',
          'openai.api_key': 'openai',
          'openai': 'openai'
        };

        const mappedKey = keyMapping[subkey] || subkey;
        config.api_keys![mappedKey] = value;
      } else {
        config[category]![subkey] = value;
      }
    } else {
      throw new Error(`Invalid config category: ${category}. Use 'api_keys' or 'settings'`);
    }
  } else {
    // Direct key
    if (!config.settings) {
      config.settings = {};
    }
    config.settings[key] = value;
  }

  await saveConfig(config);
}

/**
 * Get configuration value
 */
async function getConfig(key: string): Promise<string | undefined> {
  const config = await loadConfig();

  if (key.includes('.')) {
    const parts = key.split('.');
    const category = parts[0];
    const subkey = parts.slice(1).join('.');

    if (category === 'api_keys' && config.api_keys) {
      // Map common keys
      const keyMapping: Record<string, string> = {
        'anthropic.api_key': 'anthropic',
        'anthropic': 'anthropic',
        'openai.api_key': 'openai',
        'openai': 'openai'
      };

      const mappedKey = keyMapping[subkey] || subkey;
      return config.api_keys[mappedKey];
    } else if (category === 'settings' && config.settings) {
      return config.settings[subkey];
    }
  } else {
    if (config.settings) {
      return config.settings[key];
    }
  }

  return undefined;
}

/**
 * Delete configuration value
 */
async function deleteConfig(key: string): Promise<void> {
  const config = await loadConfig();

  if (key.includes('.')) {
    const parts = key.split('.');
    const category = parts[0];
    const subkey = parts.slice(1).join('.');

    if (category === 'api_keys' && config.api_keys) {
      const keyMapping: Record<string, string> = {
        'anthropic.api_key': 'anthropic',
        'anthropic': 'anthropic',
        'openai.api_key': 'openai',
        'openai': 'openai'
      };

      const mappedKey = keyMapping[subkey] || subkey;
      delete config.api_keys[mappedKey];
    } else if (category === 'settings' && config.settings) {
      delete config.settings[subkey];
    }
  } else {
    if (config.settings) {
      delete config.settings[key];
    }
  }

  await saveConfig(config);
}

/**
 * Mask API key for display
 */
function maskApiKey(key: string): string {
  if (key.length <= 8) {
    return '***';
  }
  return key.substring(0, 4) + '...' + key.substring(key.length - 4);
}

export function configCommand(): Command {
  const command = new Command('config');

  command
    .description('Manage configuration and API keys');

  // Set subcommand
  const setCmd = new Command('set')
    .description('Set a configuration value')
    .argument('<key>', 'Configuration key (e.g., anthropic.api_key, openai.api_key)')
    .argument('<value>', 'Configuration value')
    .action(async (key: string, value: string) => {
      try {
        await setConfig(key, value);

        // Mask if it's an API key
        const displayValue = key.includes('api_key') ? maskApiKey(value) : value;

        logger.success(`Configuration set: ${key} = ${displayValue}`);
        logger.info('');
        logger.info('Your API keys are stored securely in:');
        logger.info(chalk.gray(getConfigPath()));
      } catch (error) {
        logger.error('Failed to set configuration');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // Get subcommand
  const getCmd = new Command('get')
    .description('Get a configuration value')
    .argument('<key>', 'Configuration key')
    .option('--show-full', 'Show full API key value (security risk)')
    .action(async (key: string, options: any) => {
      try {
        const value = await getConfig(key);

        if (value === undefined) {
          logger.warn(`Configuration key not found: ${key}`);
          logger.info('');
          logger.info('Set it with:');
          logger.info(`  capsule config set ${key} <value>`);
          return;
        }

        // Mask if it's an API key and not showing full
        const displayValue = (key.includes('api_key') && !options.showFull)
          ? maskApiKey(value)
          : value;

        logger.info(`${key} = ${displayValue}`);

        if (key.includes('api_key') && !options.showFull) {
          logger.info('');
          logger.info(chalk.gray('Use --show-full to see the complete value'));
        }
      } catch (error) {
        logger.error('Failed to get configuration');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // List subcommand
  const listCmd = new Command('list')
    .description('List all configuration values')
    .option('--show-full', 'Show full API key values (security risk)')
    .action(async (options: any) => {
      try {
        const config = await loadConfig();

        logger.info('');
        logger.info(chalk.bold('Current Configuration'));
        logger.info('');

        // API Keys
        if (config.api_keys && Object.keys(config.api_keys).length > 0) {
          logger.info(chalk.bold.cyan('API Keys:'));
          for (const [key, value] of Object.entries(config.api_keys)) {
            if (value) {
              const displayValue = options.showFull ? value : maskApiKey(value);
              logger.info(`  ${key.padEnd(20)} = ${displayValue}`);
            }
          }
          logger.info('');
        }

        // Settings
        if (config.settings && Object.keys(config.settings).length > 0) {
          logger.info(chalk.bold.cyan('Settings:'));
          for (const [key, value] of Object.entries(config.settings)) {
            logger.info(`  ${key.padEnd(20)} = ${value}`);
          }
          logger.info('');
        }

        if ((!config.api_keys || Object.keys(config.api_keys).length === 0) &&
            (!config.settings || Object.keys(config.settings).length === 0)) {
          logger.warn('No configuration found');
          logger.info('');
          logger.info('Set configuration with:');
          logger.info('  capsule config set <key> <value>');
          logger.info('');
          logger.info('Examples:');
          logger.info('  capsule config set anthropic.api_key sk-ant-xxx');
          logger.info('  capsule config set openai.api_key sk-xxx');
        } else {
          logger.info(chalk.gray(`Config file: ${getConfigPath()}`));
        }

        logger.info('');
      } catch (error) {
        logger.error('Failed to list configuration');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // Delete subcommand
  const deleteCmd = new Command('delete')
    .description('Delete a configuration value')
    .argument('<key>', 'Configuration key')
    .action(async (key: string) => {
      try {
        await deleteConfig(key);
        logger.success(`Configuration deleted: ${key}`);
      } catch (error) {
        logger.error('Failed to delete configuration');
        logger.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  command.addCommand(setCmd);
  command.addCommand(getCmd);
  command.addCommand(listCmd);
  command.addCommand(deleteCmd);

  return command;
}
