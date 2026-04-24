const { SlashCommandBuilder } = require('discord.js');

const contractCommand = new SlashCommandBuilder()
  .setName('contract')
  .setDescription('Manage tracked Ethereum contracts')
  .addSubcommand(sub =>
    sub
      .setName('add')
      .setDescription('Start tracking a contract for changes')
      .addStringOption(opt =>
        opt
          .setName('address')
          .setDescription('Ethereum contract address (0x...)')
          .setRequired(true)
      )
      .addStringOption(opt =>
        opt
          .setName('ping')
          .setDescription('Role or user to ping on changes (e.g. role:123456 or user:789012)')
          .setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('remove')
      .setDescription('Stop tracking a contract')
      .addStringOption(opt =>
        opt
          .setName('address')
          .setDescription('Ethereum contract address to stop tracking')
          .setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('list')
      .setDescription('List all tracked contracts')
  )
  .addSubcommand(sub =>
    sub
      .setName('status')
      .setDescription('Show current snapshot status of a tracked contract')
      .addStringOption(opt =>
        opt
          .setName('address')
          .setDescription('Ethereum contract address')
          .setRequired(true)
      )
  );

module.exports = { contractCommand };
