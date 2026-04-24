const { fetchContractSnapshot, compareSnapshots } = require('./ethereum');
const { getAllContracts, updateContractSnapshot } = require('./store');
const { config } = require('./config');

let pollingTimer = null;
let isPolling = false;
let alertCallback = null;

// Track consecutive errors per contract for reliability
const errorCounts = {};
const MAX_CONSECUTIVE_ERRORS = 3;
const CONFIRMATION_THRESHOLD = 2; // Require 2 consecutive detections to confirm a change

// Track pending changes for confirmation (false-positive prevention)
const pendingChanges = {};

function setAlertCallback(callback) {
  alertCallback = callback;
}

async function checkContract(address, stored) {
  const key = address.toLowerCase();

  try {
    const current = await fetchContractSnapshot(address);

    // Reset error count on success
    errorCounts[key] = 0;

    // Skip comparison if we couldn't fetch data
    if (current.bytecodeError && current.abiError) {
      console.warn(`[Poller] Both ABI and bytecode fetch failed for ${address}: ${current.abiError}, ${current.bytecodeError}`);
      return;
    }

    const changes = compareSnapshots(stored, current);

    if (changes.length > 0) {
      // False-positive prevention: require confirmation
      if (!pendingChanges[key]) {
        pendingChanges[key] = { changes, count: 1, firstSeen: new Date().toISOString() };
        console.log(`[Poller] Potential change detected for ${address}, awaiting confirmation (1/${CONFIRMATION_THRESHOLD})`);
        return;
      }

      pendingChanges[key].count += 1;
      console.log(`[Poller] Change confirmation for ${address}: ${pendingChanges[key].count}/${CONFIRMATION_THRESHOLD}`);

      if (pendingChanges[key].count >= CONFIRMATION_THRESHOLD) {
        // Confirmed change
        console.log(`[Poller] CONFIRMED change for ${address}`);
        delete pendingChanges[key];

        // Update stored snapshot
        updateContractSnapshot(address, {
          abiHash: current.abiHash,
          bytecodeHash: current.bytecodeHash,
          abi: current.abi,
        });

        // Send alert
        if (alertCallback) {
          alertCallback(address, changes, stored, current);
        }
      }
    } else {
      // No changes — clear any pending change state
      if (pendingChanges[key]) {
        console.log(`[Poller] Pending change for ${address} not confirmed, clearing`);
        delete pendingChanges[key];
      }
    }
  } catch (err) {
    errorCounts[key] = (errorCounts[key] || 0) + 1;
    console.error(`[Poller] Error checking ${address} (${errorCounts[key]}/${MAX_CONSECUTIVE_ERRORS}): ${err.message}`);

    if (errorCounts[key] >= MAX_CONSECUTIVE_ERRORS) {
      console.error(`[Poller] Too many consecutive errors for ${address}, skipping until next successful check`);
    }
  }
}

async function pollAll() {
  if (isPolling) {
    console.log('[Poller] Previous poll still running, skipping this cycle');
    return;
  }

  isPolling = true;

  try {
    const contracts = getAllContracts();
    const addresses = Object.keys(contracts);

    if (addresses.length === 0) {
      return;
    }

    console.log(`[Poller] Checking ${addresses.length} contract(s)...`);

    // Check contracts sequentially to avoid rate limiting
    for (const address of addresses) {
      const key = address.toLowerCase();

      // Skip contracts with too many consecutive errors (but still try occasionally)
      if (errorCounts[key] >= MAX_CONSECUTIVE_ERRORS) {
        // Try once every 5 cycles after hitting max errors
        if (Math.random() > 0.2) continue;
        console.log(`[Poller] Retrying previously errored contract ${address}`);
      }

      await checkContract(address, contracts[address]);

      // Rate limit: small delay between contracts
      if (addresses.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  } catch (err) {
    console.error(`[Poller] Poll cycle error: ${err.message}`);
  } finally {
    isPolling = false;
  }
}

function startPolling() {
  if (pollingTimer) {
    console.log('[Poller] Already polling');
    return;
  }

  const intervalMs = config.polling.intervalSeconds * 1000;
  console.log(`[Poller] Starting polling every ${config.polling.intervalSeconds}s`);

  // Initial poll
  pollAll();

  pollingTimer = setInterval(pollAll, intervalMs);
}

function stopPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
    console.log('[Poller] Polling stopped');
  }
}

module.exports = {
  startPolling,
  stopPolling,
  setAlertCallback,
  pollAll,
};
