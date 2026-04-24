require('dotenv').config();

const config = {
  discord: {
    token: process.env.DISCORD_BOT_TOKEN,
    clientId: process.env.DISCORD_CLIENT_ID,
    guildId: process.env.DISCORD_GUILD_ID,
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY,
    baseUrl: 'https://api.etherscan.io/api',
  },
  rpc: {
    url: process.env.ETH_RPC_URL || 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
  },
  polling: {
    intervalSeconds: Math.max(10, Math.min(60, parseInt(process.env.POLL_INTERVAL_SECONDS, 10) || 15)),
  },
  alertPingTarget: process.env.ALERT_PING_TARGET || null,
  alertChannelId: process.env.ALERT_CHANNEL_ID || null,
};

function validateConfig() {
  const required = [
    ['DISCORD_BOT_TOKEN', config.discord.token],
    ['DISCORD_CLIENT_ID', config.discord.clientId],
    ['ETHERSCAN_API_KEY', config.etherscan.apiKey],
  ];

  const missing = required.filter(([, value]) => !value).map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}\nSee .env.example for details.`);
  }
}

module.exports = { config, validateConfig };
