const { REST, Routes } = require('discord.js');
const { config, validateConfig } = require('./config');
const { contractCommand } = require('./commands');

async function deployCommands() {
  validateConfig();

  const rest = new REST({ version: '10' }).setToken(config.discord.token);
  const commands = [contractCommand.toJSON()];

  try {
    console.log('[Deploy] Registering slash commands...');

    if (config.discord.guildId) {
      // Guild-specific (instant, for development)
      await rest.put(
        Routes.applicationGuildCommands(config.discord.clientId, config.discord.guildId),
        { body: commands },
      );
      console.log(`[Deploy] Commands registered for guild ${config.discord.guildId}`);
    } else {
      // Global (may take up to 1 hour to propagate)
      await rest.put(
        Routes.applicationCommands(config.discord.clientId),
        { body: commands },
      );
      console.log('[Deploy] Commands registered globally (may take up to 1 hour to propagate)');
    }
  } catch (err) {
    console.error(`[Deploy] Failed to register commands: ${err.message}`);
    process.exit(1);
  }
}

deployCommands();
