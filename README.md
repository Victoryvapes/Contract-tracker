# ETH Contract Tracker Bot

A Discord bot that monitors Ethereum smart contracts for changes in ABI and bytecode. When a change is detected, the bot sends alerts to a designated Discord channel with optional role/user pings.

## Features

- **`/contract add <address>`** — Register an Ethereum contract for monitoring
- **`/contract remove <address>`** — Stop tracking a contract
- **`/contract list`** — List all tracked contracts
- **`/contract status <address>`** — View current snapshot of a tracked contract
- **ABI monitoring** via Etherscan API (detects re-verification, ABI changes)
- **Bytecode monitoring** via Ethereum JSON-RPC (detects proxy upgrades, self-destruct)
- **Configurable polling** interval (10–60 seconds)
- **Role/user pings** on change detection
- **Persistent storage** — tracked contracts survive bot restarts (JSON file)
- **False-positive prevention** — changes must be confirmed across multiple poll cycles
- **Rate-limit aware** — sequential contract checks with delays to avoid API throttling
- **Error resilience** — consecutive error tracking with automatic retry backoff

## Prerequisites

- Node.js 18+
- A Discord bot token ([create one here](https://discord.com/developers/applications))
- An Etherscan API key ([get one here](https://etherscan.io/myapikey))
- An Ethereum JSON-RPC endpoint (e.g. [Infura](https://infura.io), [Alchemy](https://www.alchemy.com))

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` and fill in your credentials:

| Variable | Required | Description |
|----------|----------|-------------|
| `DISCORD_BOT_TOKEN` | Yes | Discord bot token |
| `DISCORD_CLIENT_ID` | Yes | Discord application ID |
| `DISCORD_GUILD_ID` | No | Guild ID for instant command deployment (dev) |
| `ETHERSCAN_API_KEY` | Yes | Etherscan API key |
| `ETH_RPC_URL` | No | Ethereum RPC endpoint (defaults to Infura placeholder) |
| `POLL_INTERVAL_SECONDS` | No | Polling interval in seconds (default: 15, range: 10–60) |
| `ALERT_PING_TARGET` | No | Default role/user to ping (e.g. `role:123456` or `user:789012`) |
| `ALERT_CHANNEL_ID` | No | Override alert channel (defaults to registration channel) |

### 3. Register slash commands

```bash
npm run deploy-commands
```

### 4. Start the bot

```bash
npm start
```

## Discord Bot Setup

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications)
2. Create a new application
3. Go to **Bot** tab → click **Reset Token** → copy the token
4. Go to **OAuth2** → **URL Generator**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Send Messages`, `Embed Links`, `Use Slash Commands`
5. Use the generated URL to invite the bot to your server

## Architecture

```
src/
├── index.js          # Bot entry point, Discord client setup
├── config.js         # Environment variable loading and validation
├── commands.js       # Slash command definitions
├── handlers.js       # Command interaction handlers
├── ethereum.js       # Etherscan API + RPC integration
├── poller.js         # Polling loop with change detection
├── alerts.js         # Alert message formatting and delivery
├── store.js          # Persistent JSON storage for tracked contracts
└── deploy-commands.js # One-time slash command registration script
```

## How Change Detection Works

1. When a contract is registered via `/contract add`, the bot fetches:
   - **ABI** from Etherscan API (if the contract is verified)
   - **Bytecode** from Ethereum RPC (`eth_getCode`)
2. SHA-256 hashes of both are stored as the initial snapshot
3. The polling loop checks each contract at the configured interval
4. If a hash mismatch is detected, it must be confirmed across **2 consecutive poll cycles** before an alert is sent (false-positive prevention)
5. Alerts include embedded details about what changed (ABI, bytecode, or both)

## What Changes Can Be Detected

| Change Type | Cause | Detection Method |
|-------------|-------|-----------------|
| Bytecode change | Proxy upgrade (e.g. UUPS, Transparent Proxy) | RPC `eth_getCode` hash comparison |
| Bytecode removal | Contract `SELFDESTRUCT` | Bytecode becomes `0x` |
| ABI change | Contract re-verified on Etherscan | Etherscan API ABI hash comparison |
| ABI appeared | Previously unverified contract verified | Etherscan API returns ABI |
| ABI removed | Etherscan source code removed | Etherscan API returns error |

## Reliability Features

- **Confirmation threshold**: Changes must persist across 2+ consecutive polls to trigger an alert
- **Consecutive error tracking**: After 3 consecutive fetch failures for a contract, it's checked less frequently (probabilistic retry)
- **Sequential checking**: Contracts are checked one at a time with 1s delays to respect API rate limits
- **Graceful shutdown**: Clean disconnect on SIGINT/SIGTERM
- **Atomic file writes**: Contract data is persisted to JSON after every update

## License

ISC
