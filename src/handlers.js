const { EmbedBuilder } = require('discord.js');
const { ethers } = require('ethers');
const { fetchContractSnapshot } = require('./ethereum');
const { addContract, removeContract, getContract, getAllContracts } = require('./store');
const { config } = require('./config');

function isValidAddress(address) {
  try {
    return ethers.isAddress(address);
  } catch {
    return false;
  }
}

function formatAddress(address) {
  return `\`${address.slice(0, 6)}...${address.slice(-4)}\``;
}

function etherscanLink(address) {
  return `[${formatAddress(address)}](https://etherscan.io/address/${address})`;
}

async function handleContractAdd(interaction) {
  const address = interaction.options.getString('address').trim();
  const ping = interaction.options.getString('ping') || config.alertPingTarget;

  if (!isValidAddress(address)) {
    return interaction.reply({
      content: '**Invalid Ethereum address.** Please provide a valid 0x-prefixed address.',
      ephemeral: true,
    });
  }

  // Check if already tracked
  const existing = getContract(address);
  if (existing) {
    return interaction.reply({
      content: `Contract ${etherscanLink(address)} is already being tracked.`,
      ephemeral: true,
    });
  }

  await interaction.deferReply();

  try {
    const snapshot = await fetchContractSnapshot(address);

    if (!snapshot.bytecode && !snapshot.abi) {
      return interaction.editReply({
        content: `**Could not fetch contract data for ${formatAddress(address)}.**\n` +
          `Bytecode: ${snapshot.bytecodeError || 'N/A'}\n` +
          `ABI: ${snapshot.abiError || 'N/A'}\n\n` +
          'Make sure this is a valid contract address on Ethereum mainnet.',
      });
    }

    const contractData = {
      abiHash: snapshot.abiHash,
      bytecodeHash: snapshot.bytecodeHash,
      abi: snapshot.abi,
      abiVerified: snapshot.abiVerified,
      channelId: interaction.channelId,
      guildId: interaction.guildId,
      pingTarget: ping,
      addedBy: interaction.user.id,
    };

    addContract(address, contractData);

    const embed = new EmbedBuilder()
      .setTitle('Contract Tracking Started')
      .setColor(0x00ff00)
      .addFields(
        { name: 'Address', value: etherscanLink(address), inline: true },
        { name: 'ABI Verified', value: snapshot.abiVerified ? 'Yes' : 'No', inline: true },
        { name: 'Bytecode', value: snapshot.bytecodeHash ? `\`${snapshot.bytecodeHash.slice(0, 12)}...\`` : 'N/A', inline: true },
        { name: 'ABI Hash', value: snapshot.abiHash ? `\`${snapshot.abiHash.slice(0, 12)}...\`` : 'N/A', inline: true },
        { name: 'Alert Channel', value: `<#${interaction.channelId}>`, inline: true },
        { name: 'Ping Target', value: ping ? `\`${ping}\`` : 'None', inline: true },
      )
      .setFooter({ text: `Polling every ${config.polling.intervalSeconds}s` })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error(`[Handler] Error adding contract ${address}: ${err.message}`);
    return interaction.editReply({
      content: `**Error fetching contract data:** ${err.message}`,
    });
  }
}

async function handleContractRemove(interaction) {
  const address = interaction.options.getString('address').trim();

  if (!isValidAddress(address)) {
    return interaction.reply({
      content: '**Invalid Ethereum address.**',
      ephemeral: true,
    });
  }

  const removed = removeContract(address);
  if (removed) {
    return interaction.reply({
      content: `Stopped tracking contract ${etherscanLink(address)}.`,
    });
  }

  return interaction.reply({
    content: `Contract ${formatAddress(address)} was not being tracked.`,
    ephemeral: true,
  });
}

async function handleContractList(interaction) {
  const contracts = getAllContracts();
  const entries = Object.values(contracts);

  if (entries.length === 0) {
    return interaction.reply({
      content: 'No contracts are currently being tracked. Use `/contract add` to start tracking.',
      ephemeral: true,
    });
  }

  const embed = new EmbedBuilder()
    .setTitle(`Tracked Contracts (${entries.length})`)
    .setColor(0x3498db)
    .setTimestamp();

  for (const contract of entries) {
    const status = [];
    if (contract.abiVerified) status.push('ABI Verified');
    if (contract.bytecodeHash) status.push('Bytecode Tracked');
    if (contract.lastChecked) status.push(`Last checked: ${new Date(contract.lastChecked).toLocaleString()}`);

    embed.addFields({
      name: formatAddress(contract.address),
      value: `${etherscanLink(contract.address)}\n${status.join(' | ') || 'Pending first check'}`,
      inline: false,
    });
  }

  return interaction.reply({ embeds: [embed] });
}

async function handleContractStatus(interaction) {
  const address = interaction.options.getString('address').trim();

  if (!isValidAddress(address)) {
    return interaction.reply({
      content: '**Invalid Ethereum address.**',
      ephemeral: true,
    });
  }

  const contract = getContract(address);
  if (!contract) {
    return interaction.reply({
      content: `Contract ${formatAddress(address)} is not being tracked.`,
      ephemeral: true,
    });
  }

  const embed = new EmbedBuilder()
    .setTitle('Contract Status')
    .setColor(0x9b59b6)
    .addFields(
      { name: 'Address', value: etherscanLink(address), inline: false },
      { name: 'ABI Verified', value: contract.abiVerified ? 'Yes' : 'No', inline: true },
      { name: 'ABI Hash', value: contract.abiHash ? `\`${contract.abiHash.slice(0, 16)}...\`` : 'N/A', inline: true },
      { name: 'Bytecode Hash', value: contract.bytecodeHash ? `\`${contract.bytecodeHash.slice(0, 16)}...\`` : 'N/A', inline: true },
      { name: 'Alert Channel', value: contract.channelId ? `<#${contract.channelId}>` : 'N/A', inline: true },
      { name: 'Ping Target', value: contract.pingTarget || 'None', inline: true },
      { name: 'Added By', value: contract.addedBy ? `<@${contract.addedBy}>` : 'Unknown', inline: true },
      { name: 'Added At', value: contract.addedAt || 'Unknown', inline: true },
      { name: 'Last Checked', value: contract.lastChecked || 'Pending', inline: true },
    )
    .setTimestamp();

  return interaction.reply({ embeds: [embed] });
}

module.exports = {
  handleContractAdd,
  handleContractRemove,
  handleContractList,
  handleContractStatus,
};
