const { ethers } = require('ethers');
const { config } = require('./config');
const crypto = require('crypto');

let provider = null;

function getProvider() {
  if (!provider) {
    provider = new ethers.JsonRpcProvider(config.rpc.url);
  }
  return provider;
}

function hashData(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

async function fetchAbiFromEtherscan(address) {
  const url = new URL(config.etherscan.baseUrl);
  url.searchParams.set('module', 'contract');
  url.searchParams.set('action', 'getabi');
  url.searchParams.set('address', address);
  url.searchParams.set('apikey', config.etherscan.apiKey);

  const response = await fetch(url.toString());
  const data = await response.json();

  if (data.status !== '1' || data.message === 'NOTOK') {
    if (data.result && data.result.includes('not verified')) {
      return { abi: null, verified: false, error: 'Contract source code not verified' };
    }
    return { abi: null, verified: false, error: data.result || 'Unknown Etherscan error' };
  }

  try {
    const abi = JSON.parse(data.result);
    return { abi, verified: true, error: null };
  } catch (err) {
    return { abi: null, verified: false, error: `Failed to parse ABI: ${err.message}` };
  }
}

async function fetchBytecode(address) {
  try {
    const rpcProvider = getProvider();
    const code = await rpcProvider.getCode(address);
    if (!code || code === '0x') {
      return { bytecode: null, error: 'No bytecode found (not a contract or self-destructed)' };
    }
    return { bytecode: code, error: null };
  } catch (err) {
    return { bytecode: null, error: `RPC error: ${err.message}` };
  }
}

async function fetchContractSnapshot(address) {
  const [abiResult, bytecodeResult] = await Promise.all([
    fetchAbiFromEtherscan(address),
    fetchBytecode(address),
  ]);

  const snapshot = {
    address: address.toLowerCase(),
    abi: abiResult.abi,
    abiHash: abiResult.abi ? hashData(JSON.stringify(abiResult.abi)) : null,
    abiVerified: abiResult.verified,
    abiError: abiResult.error,
    bytecode: bytecodeResult.bytecode,
    bytecodeHash: bytecodeResult.bytecode ? hashData(bytecodeResult.bytecode) : null,
    bytecodeError: bytecodeResult.error,
    fetchedAt: new Date().toISOString(),
  };

  return snapshot;
}

function compareSnapshots(stored, current) {
  const changes = [];

  // Compare bytecode hashes
  if (stored.bytecodeHash && current.bytecodeHash) {
    if (stored.bytecodeHash !== current.bytecodeHash) {
      changes.push({
        type: 'bytecode',
        message: 'Contract bytecode has changed',
        oldHash: stored.bytecodeHash,
        newHash: current.bytecodeHash,
      });
    }
  } else if (stored.bytecodeHash && !current.bytecodeHash) {
    changes.push({
      type: 'bytecode_removed',
      message: 'Contract bytecode is no longer available (possible self-destruct)',
      oldHash: stored.bytecodeHash,
      newHash: null,
    });
  } else if (!stored.bytecodeHash && current.bytecodeHash) {
    changes.push({
      type: 'bytecode_appeared',
      message: 'Contract bytecode appeared where none existed before',
      oldHash: null,
      newHash: current.bytecodeHash,
    });
  }

  // Compare ABI hashes
  if (stored.abiHash && current.abiHash) {
    if (stored.abiHash !== current.abiHash) {
      changes.push({
        type: 'abi',
        message: 'Contract ABI has changed (re-verified or updated on Etherscan)',
        oldHash: stored.abiHash,
        newHash: current.abiHash,
      });
    }
  } else if (stored.abiHash && !current.abiHash) {
    changes.push({
      type: 'abi_removed',
      message: 'Contract ABI is no longer available on Etherscan',
      oldHash: stored.abiHash,
      newHash: null,
    });
  } else if (!stored.abiHash && current.abiHash) {
    changes.push({
      type: 'abi_appeared',
      message: 'Contract ABI is now available on Etherscan (newly verified)',
      oldHash: null,
      newHash: current.abiHash,
    });
  }

  return changes;
}

module.exports = {
  fetchContractSnapshot,
  compareSnapshots,
  hashData,
};
