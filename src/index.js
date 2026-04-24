const { Client, GatewayIntentBits, Events } = require('discord.js');
const { config, validateConfig } = require('./config');
const { handleContractAdd, handleContractRemove, handleContractList, handleContractStatus } = require('./handlers');
const { startPolling, setAlertCallback } = require('./poller');
const { createAlertHandler } = require('./alerts');

function main() {
  validateConfig();

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  client.once(Events.ClientReady, (readyClient) => {
    console.log(`[Bot] Logged in as ${readyClient.user.tag}`);
    console.log(`[Bot] Serving ${readyClient.guilds.cache.size} guild(s)`);

    // Set up alert handler
    const alertHandler = createAlertHandler(client);
    setAlertCallback(alertHandler);

    // Start polling
    startPolling();

    console.log('[Bot] Ready and polling for contract changes');
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName !== 'contract') return;

    const subcommand = interaction.options.getSubcommand();

    try {
      switch (subcommand) {
        case 'add':
          await handleContractAdd(interaction);
          break;
        case 'remove':
          await handleContractRemove(interaction);
          break;
        case 'list':
          await handleContractList(interaction);
          break;
        case 'status':
          await handleContractStatus(interaction);
          break;
        default:
          await interaction.reply({
            content: `Unknown subcommand: ${subcommand}`,
            ephemeral: true,
          });
      }
    } catch (err) {
      console.error(`[Bot] Command error (${subcommand}): ${err.message}`);
      const reply = {
        content: `An error occurred: ${err.message}`,
        ephemeral: true,
      };
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(reply);
      } else {
        await interaction.reply(reply);
      }
    }
  });

  // Graceful shutdown
  const shutdown = (signal) => {
    console.log(`[Bot] Received ${signal}, shutting down...`);
    client.destroy();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  client.login(config.discord.token).catch((err) => {
    console.error(`[Bot] Login failed: ${err.message}`);
    console.error('Make sure DISCORD_BOT_TOKEN is correct in your .env file');
    process.exit(1);
  });
}

main();
