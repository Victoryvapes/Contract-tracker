const fs = require('fs');
const path = require('path');

const STORE_PATH = path.join(__dirname, '..', 'data', 'contracts.json');

function ensureDataDir() {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadContracts() {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`[Store] Failed to load contracts: ${err.message}`);
    return {};
  }
}

function saveContracts(contracts) {
  ensureDataDir();
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(contracts, null, 2), 'utf-8');
  } catch (err) {
    console.error(`[Store] Failed to save contracts: ${err.message}`);
  }
}

function addContract(address, data) {
  const contracts = loadContracts();
  contracts[address.toLowerCase()] = {
    ...data,
    address: address.toLowerCase(),
    addedAt: new Date().toISOString(),
  };
  saveContracts(contracts);
  return contracts[address.toLowerCase()];
}

function removeContract(address) {
  const contracts = loadContracts();
  const key = address.toLowerCase();
  if (contracts[key]) {
    delete contracts[key];
    saveContracts(contracts);
    return true;
  }
  return false;
}

function getContract(address) {
  const contracts = loadContracts();
  return contracts[address.toLowerCase()] || null;
}

function getAllContracts() {
  return loadContracts();
}

function updateContractSnapshot(address, snapshot) {
  const contracts = loadContracts();
  const key = address.toLowerCase();
  if (contracts[key]) {
    contracts[key].abiHash = snapshot.abiHash;
    contracts[key].bytecodeHash = snapshot.bytecodeHash;
    contracts[key].abi = snapshot.abi;
    contracts[key].lastChecked = new Date().toISOString();
    saveContracts(contracts);
    return contracts[key];
  }
  return null;
}

module.exports = {
  loadContracts,
  saveContracts,
  addContract,
  removeContract,
  getContract,
  getAllContracts,
  updateContractSnapshot,
};
