#!/usr/bin/env node
/**
 * Hermes Agent Attestation Script
 * Creates, verifies, and lists EAS attestations for AI agents.
 *
 * Usage:
 *   node attest.js identity --name "hermes-main" --owner 0x...
 *   node attest.js task --type "deploy" --description "Deployed app"
 *   node attest.js verify --uid 0x...
 *   node attest.js list --address 0x...
 */

const { EAS, SchemaRegistry, SchemaEncoder } = require("@ethereum-attestation-service/eas-sdk");
const { ethers } = require("ethers");
const { config } = require("dotenv");
const { readFileSync, writeFileSync, existsSync, mkdirSync } = require("fs");
const { join, dirname } = require("path");

const SKILL_DIR = join(__dirname, "..");
const SCHEMA_CACHE = join(SKILL_DIR, ".schema-cache.json");
const ATTESTATIONS_FILE = join(
  process.env.HOME,
  ".hermes",
  "memory",
  "attestations.json"
);

// Load .env from skill directory
config({ path: join(SKILL_DIR, ".env") });

// ── Network configs ──────────────────────────────────────────────
const NETWORKS = {
  sepolia: {
    eas: "0xC2679fBD37d54388Ce493F1DB75320D236e1815e",
    registry: "0x0a7E2Ff54e76B8E6659aedc9103FB21c038050D0",
    rpc: "https://rpc.sepolia.org",
    explorer: "https://sepolia.easscan.org",
  },
  ethereum: {
    eas: "0xA1207F3BBa224E2c9c3c6D5aF63D816e64D54892",
    registry: "0xA7b39296258348C78294F95B872b282326A97BDF",
    rpc: "https://eth.llamarpc.com",
    explorer: "https://easscan.org",
  },
  optimism: {
    eas: "0x4200000000000000000000000000000000000021",
    registry: "0x4200000000000000000000000000000000000020",
    rpc: "https://mainnet.optimism.io",
    explorer: "https://optimism.easscan.org",
  },
  base: {
    eas: "0x4200000000000000000000000000000000000021",
    registry: "0x4200000000000000000000000000000000000020",
    rpc: "https://mainnet.base.org",
    explorer: "https://base.easscan.org",
  },
  arbitrum: {
    eas: "0xbD75f629A22Dc1ceD33dDA0b68c546A1c035c458",
    registry: "0xA310da9c5B885E7fb3fbA9D66E9Ba6Df512b78eB",
    rpc: "https://arb1.arbitrum.io/rpc",
    explorer: "https://arbitrum.easscan.org",
  },
};

// ── Helpers ──────────────────────────────────────────────────────
function parseArgs(args) {
  const result = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      const key = args[i].slice(2);
      const val = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : true;
      result[key] = val;
    }
  }
  return result;
}

function loadJSON(path, fallback) {
  if (fallback === undefined) fallback = null;
  try {
    return JSON.parse(readFileSync(path, "utf-8"));
  } catch {
    return fallback;
  }
}

function saveJSON(path, data) {
  const dir = dirname(path);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function loadSchemaCache() {
  return loadJSON(SCHEMA_CACHE, {});
}

function saveSchemaCache(cache) {
  saveJSON(SCHEMA_CACHE, cache);
}

function loadAttestations() {
  return loadJSON(ATTESTATIONS_FILE, []);
}

function appendAttestation(entry) {
  const list = loadAttestations();
  list.push(entry);
  saveJSON(ATTESTATIONS_FILE, list);
}

function getNetwork() {
  const name = process.env.ATTEST_NETWORK || "sepolia";
  const net = NETWORKS[name];
  if (!net) {
    console.error("Unknown network: " + name + ". Supported: " + Object.keys(NETWORKS).join(", "));
    process.exit(1);
  }
  return Object.assign({}, net, { name });
}

function getProvider(network) {
  const rpcUrl = process.env.ATTEST_RPC_URL || network.rpc;
  return new ethers.JsonRpcProvider(rpcUrl);
}

function getSigner(provider) {
  const pk = process.env.ATTEST_PRIVATE_KEY;
  if (!pk) {
    console.error("ATTEST_PRIVATE_KEY is not set. Export it or add to ~/.hermes/skills/attest/.env");
    process.exit(1);
  }
  return new ethers.Wallet(pk, provider);
}

// ── Schema registration ─────────────────────────────────────────
async function ensureSchema(registry, schemaFile, signer) {
  const cache = loadSchemaCache();
  const schemaKey = schemaFile.replace(".json", "");
  const network = getNetwork();

  const cacheKey = network.name + ":" + schemaKey;
  if (cache[cacheKey]) {
    console.log('Schema "' + schemaKey + '" already registered: ' + cache[cacheKey]);
    return cache[cacheKey];
  }

  const schemaDef = loadJSON(join(SKILL_DIR, "schemas", schemaFile));
  if (!schemaDef) {
    console.error("Schema file not found: schemas/" + schemaFile);
    process.exit(1);
  }

  console.log('Registering schema "' + schemaKey + '" on ' + network.name + "...");

  const tx = await registry.register({
    schema: schemaDef.schema,
    resolverAddress: schemaDef.resolver,
    revocable: schemaDef.revocable,
  });

  const schemaUID = await tx.wait();
  console.log("Schema registered! UID: " + schemaUID);

  cache[cacheKey] = schemaUID;
  saveSchemaCache(cache);
  return schemaUID;
}

// ── Commands ────────────────────────────────────────────────────

async function cmdIdentity(flags) {
  const agentName = flags.name || "hermes-agent";
  const ownerAddr = flags.owner;
  const version = flags.version || "1.0.0";
  const platform = flags.platform || "hermes";

  if (!ownerAddr) {
    console.error("--owner is required (your wallet address)");
    process.exit(1);
  }

  const network = getNetwork();
  const provider = getProvider(network);
  const signer = getSigner(provider);
  const signerAddr = await signer.getAddress();

  console.log("Creating identity attestation on " + network.name);
  console.log("  Agent: " + agentName + " v" + version);
  console.log("  Owner: " + ownerAddr);
  console.log("  Signer: " + signerAddr);

  // Initialize contracts
  const eas = new EAS(network.eas);
  eas.connect(signer);
  const registry = new SchemaRegistry(network.registry);
  registry.connect(signer);

  // Ensure schema exists
  const schemaUID = await ensureSchema(registry, "agent-identity.json", signer);

  // Encode data
  const encoder = new SchemaEncoder(
    "address owner, string agentName, string version, string platform"
  );
  const encodedData = encoder.encodeData([
    { name: "owner", value: ownerAddr, type: "address" },
    { name: "agentName", value: agentName, type: "string" },
    { name: "version", value: version, type: "string" },
    { name: "platform", value: platform, type: "string" },
  ]);

  // Create attestation
  console.log("Sending attestation transaction...");
  const tx = await eas.attest({
    schema: schemaUID,
    data: {
      recipient: ownerAddr,
      expirationTime: 0n,
      revocable: true,
      data: encodedData,
    },
  });

  const uid = await tx.wait();
  console.log("\nIdentity attestation created!");
  console.log("  UID: " + uid);
  console.log("  Explorer: " + network.explorer + "/attestation/view/" + uid);

  // Save to memory
  appendAttestation({
    uid,
    type: "identity",
    schema: schemaUID,
    network: network.name,
    timestamp: Math.floor(Date.now() / 1000),
    description: "Agent identity: " + agentName + " v" + version,
    agentName,
    owner: ownerAddr,
  });

  console.log("\nSaved to " + ATTESTATIONS_FILE);
  return uid;
}

async function cmdTask(flags) {
  const taskType = flags.type || "general";
  const description = flags.description;
  const contentHash = flags["content-hash"] || flags.hash || "auto";

  if (!description) {
    console.error("--description is required");
    process.exit(1);
  }

  const network = getNetwork();
  const provider = getProvider(network);
  const signer = getSigner(provider);

  // Compute task hash
  let taskHash;
  if (contentHash === "auto") {
    taskHash = ethers.keccak256(ethers.toUtf8Bytes(description));
  } else {
    taskHash = contentHash.startsWith("0x") ? contentHash : "0x" + contentHash;
  }

  // Find identity attestation for refUID
  const attestations = loadAttestations();
  const identityAttestation = attestations.find(
    function(a) { return a.type === "identity" && a.network === network.name; }
  );
  const refUID = identityAttestation ? identityAttestation.uid : ethers.ZeroHash;

  const timestamp = BigInt(Math.floor(Date.now() / 1000));

  console.log("Creating task attestation on " + network.name);
  console.log("  Type: " + taskType);
  console.log("  Description: " + description);
  console.log("  Hash: " + taskHash);
  console.log("  RefUID (identity): " + refUID);

  const eas = new EAS(network.eas);
  eas.connect(signer);
  const registry = new SchemaRegistry(network.registry);
  registry.connect(signer);

  const schemaUID = await ensureSchema(registry, "task-completion.json", signer);

  const encoder = new SchemaEncoder(
    "string taskType, bytes32 taskHash, string description, uint64 timestamp"
  );
  const encodedData = encoder.encodeData([
    { name: "taskType", value: taskType, type: "string" },
    { name: "taskHash", value: taskHash, type: "bytes32" },
    { name: "description", value: description, type: "string" },
    { name: "timestamp", value: timestamp, type: "uint64" },
  ]);

  console.log("Sending attestation transaction...");
  const tx = await eas.attest({
    schema: schemaUID,
    data: {
      recipient: ethers.ZeroAddress,
      expirationTime: 0n,
      revocable: true,
      refUID,
      data: encodedData,
    },
  });

  const uid = await tx.wait();
  console.log("\nTask attestation created!");
  console.log("  UID: " + uid);
  console.log("  Explorer: " + network.explorer + "/attestation/view/" + uid);

  appendAttestation({
    uid,
    type: "task",
    schema: schemaUID,
    network: network.name,
    timestamp: Number(timestamp),
    description: taskType + ": " + description,
    taskType,
    taskHash,
    refUID,
  });

  console.log("Saved to " + ATTESTATIONS_FILE);
  return uid;
}

async function cmdVerify(flags) {
  const uid = flags.uid;
  if (!uid) {
    console.error("--uid is required");
    process.exit(1);
  }

  const network = getNetwork();
  const provider = getProvider(network);

  const eas = new EAS(network.eas);
  eas.connect(provider);

  console.log("Fetching attestation " + uid + " on " + network.name + "...");
  const attestation = await eas.getAttestation(uid);

  console.log("\nAttestation found:");
  console.log("  UID:          " + attestation.uid);
  console.log("  Schema:       " + attestation.schema);
  console.log("  Attester:     " + attestation.attester);
  console.log("  Recipient:    " + attestation.recipient);
  console.log("  RefUID:       " + attestation.refUID);
  console.log("  Time:         " + new Date(Number(attestation.time) * 1000).toISOString());
  console.log("  Revocable:    " + attestation.revocable);
  console.log("  Revoked:      " + (attestation.revocationTime > 0n));
  console.log("  Data (hex):   " + attestation.data.slice(0, 66) + "...");
  console.log("  Explorer:     " + network.explorer + "/attestation/view/" + uid);

  return attestation;
}

async function cmdList(flags) {
  const address = flags.address;
  if (!address) {
    // Show local attestations from memory
    const attestations = loadAttestations();
    if (attestations.length === 0) {
      console.log("No attestations found in local memory.");
      return;
    }
    console.log("Local attestations (" + attestations.length + "):\n");
    for (const a of attestations) {
      console.log("  [" + a.type + "] " + a.uid);
      console.log("    " + a.description);
      console.log("    Network: " + a.network + " | Time: " + new Date(a.timestamp * 1000).toISOString());
      console.log();
    }
    return attestations;
  }

  // Query EAS GraphQL
  const network = getNetwork();
  const graphqlUrl = network.explorer + "/graphql";

  console.log("Querying attestations for " + address + " on " + network.name + "...");

  const query = `
    query Attestations($where: AttestationWhereInput) {
      attestations(where: $where, orderBy: [{ time: desc }], take: 25) {
        id
        attester
        recipient
        schemaId
        time
        revoked
        data
      }
    }
  `;

  const resp = await fetch(graphqlUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      variables: {
        where: {
          OR: [
            { attester: { equals: address } },
            { recipient: { equals: address } },
          ],
        },
      },
    }),
  });

  const json = await resp.json();
  const items = json && json.data ? json.data.attestations || [] : [];

  if (items.length === 0) {
    console.log("No attestations found for this address.");
    return [];
  }

  console.log("\nFound " + items.length + " attestation(s):\n");
  for (const a of items) {
    console.log("  UID:      " + a.id);
    console.log("  Schema:   " + a.schemaId);
    console.log("  Attester: " + a.attester);
    console.log("  Time:     " + new Date(a.time * 1000).toISOString());
    console.log("  Revoked:  " + a.revoked);
    console.log("  Explorer: " + network.explorer + "/attestation/view/" + a.id);
    console.log();
  }

  return items;
}

// ── Main ────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const rest = args.slice(1);
  const flags = parseArgs(rest);

  const commands = {
    identity: cmdIdentity,
    task: cmdTask,
    verify: cmdVerify,
    list: cmdList,
  };

  if (!command || !commands[command]) {
    console.log([
      "",
      "Hermes Agent Attestation Tool",
      "",
      "Usage:",
      "  node attest.js <command> [options]",
      "",
      "Commands:",
      "  identity   Create an agent identity attestation",
      "  task       Create a task completion attestation",
      "  verify     Verify an attestation by UID",
      "  list       List attestations (local or by address)",
      "",
      "Options:",
      "  --name         Agent name (identity)",
      "  --owner        Owner wallet address (identity)",
      "  --version      Agent version (identity, default: 1.0.0)",
      "  --platform     Platform name (identity, default: hermes)",
      "  --type         Task type (task)",
      "  --description  Task description (task)",
      "  --content-hash Content hash or \"auto\" (task)",
      "  --uid          Attestation UID (verify)",
      "  --address      Wallet address (list)",
      "  --network      Network override",
      "",
      "Environment:",
      "  ATTEST_PRIVATE_KEY  Wallet private key",
      "  ATTEST_RPC_URL      RPC endpoint",
      "  ATTEST_NETWORK      Network (sepolia|ethereum|optimism|base|arbitrum)",
      "",
    ].join("\n"));
    process.exit(command ? 1 : 0);
  }

  try {
    await commands[command](flags);
  } catch (err) {
    console.error("\nError: " + err.message);
    if (process.env.DEBUG) console.error(err);
    process.exit(1);
  }
}

main();
