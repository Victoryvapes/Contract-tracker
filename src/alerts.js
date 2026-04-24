const { EmbedBuilder } = require('discord.js');

function formatPingTarget(target) {
  if (!target) return '';

  const trimmed = target.trim();
  if (trimmed.startsWith('role:')) {
    const roleId = trimmed.slice(5).trim();
    return `<@&${roleId}>`;
  }
  if (trimmed.startsWith('user:')) {
    const userId = trimmed.slice(5).trim();
    return `<@${userId}>`;
  }

  // If it looks like a raw ID, assume it's a user
  if (/^\d+$/.test(trimmed)) {
    return `<@${trimmed}>`;
  }

  return trimmed;
}

function buildChangeEmbed(address, changes) {
  const embed = new EmbedBuilder()
    .setTitle('Contract Change Detected')
    .setColor(0xff0000)
    .setURL(`https://etherscan.io/address/${address}`)
    .addFields(
      { name: 'Contract', value: `\`${address}\``, inline: false },
    )
    .setTimestamp();

  for (const change of changes) {
    const details = [];
    if (change.oldHash) details.push(`Old: \`${change.oldHash.slice(0, 16)}...\``);
    if (change.newHash) details.push(`New: \`${change.newHash.slice(0, 16)}...\``);

    embed.addFields({
      name: `${getChangeIcon(change.type)} ${change.message}`,
      value: details.join('\n') || 'No additional details',
      inline: false,
    });
  }

  embed.setFooter({ text: 'This change was confirmed across multiple polling cycles to prevent false positives.' });

  return embed;
}

function getChangeIcon(type) {
  switch (type) {
    case 'bytecode':
    case 'bytecode_removed':
      return '\u{1f6a8}'; // rotating light
    case 'bytecode_appeared':
      return '\u{1f195}'; // new
    case 'abi':
    case 'abi_removed':
      return '\u{1f4dd}'; // memo
    case 'abi_appeared':
      return '\u{2705}'; // check
    default:
      return '\u{26a0}\u{fe0f}'; // warning
  }
}

function createAlertHandler(client) {
  return async function sendAlert(address, changes, storedData) {
    try {
      const channelId = storedData.channelId;
      if (!channelId) {
        console.error(`[Alert] No channel ID configured for ${address}`);
        return;
      }

      const channel = await client.channels.fetch(channelId);
      if (!channel) {
        console.error(`[Alert] Could not find channel ${channelId}`);
        return;
      }

      const embed = buildChangeEmbed(address, changes);
      const pingStr = formatPingTarget(storedData.pingTarget);

      const messageContent = pingStr
        ? `${pingStr} **Contract change detected!**`
        : '**Contract change detected!**';

      await channel.send({
        content: messageContent,
        embeds: [embed],
      });

      console.log(`[Alert] Change alert sent for ${address} in channel ${channelId}`);
    } catch (err) {
      console.error(`[Alert] Failed to send alert for ${address}: ${err.message}`);
    }
  };
}

module.exports = { createAlertHandler, buildChangeEmbed, formatPingTarget };
