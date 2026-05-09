---
name: attest
version: 0.1.0
description: >
  Agent attestation skill — use this WHENEVER the user mentions attestations,
  EAS, identity verification, proof of work, agent credentials, onchain
  identity, trust, or reputation. Creates, verifies, and manages Ethereum
  Attestation Service (EAS) attestations from Hermes. Supports agent identity
  attestations (proof that this agent exists and is controlled by a known
  address), task completion attestations (proof of work done), and verification
  of third-party attestations. Works on Sepolia testnet by default, supports
  Ethereum mainnet, Optimism, Base, and Arbitrum. All attestation UIDs are
  saved to agent memory for future reference.
author: Zhekinmaksim
license: MIT
requires:
  - node >= 18
  - npm
env:
  - ATTEST_RPC_URL           # RPC endpoint (default: Sepolia public)
  - ATTEST_PRIVATE_KEY        # Wallet private key for signing
  - ATTEST_NETWORK            # sepolia | ethereum | optimism | base | arbitrum (default: sepolia)
---

# attest — Agent Attestation Skill

Onchain identity and proof-of-work attestations for Hermes agents via
Ethereum Attestation Service (EAS).

An agent that can prove who it is, what it did, and verify others.

## When to use

- "Create an attestation for this task"
- "Attest that I completed the hackathon submission"
- "Verify this attestation UID"
- "Register my agent identity onchain"
- "Check if this address has any attestations"
- "Create a proof of work for this PR"

---

## Concepts

**Agent identity attestation** — the agent attests to its own existence and
ownership. Schema: `address owner, string agentName, string version, string
platform`. Created once, referenced in all subsequent attestations. The UID
is stored in agent memory as the agent's onchain identity root.

**Task attestation** — proof that the agent completed a specific task. Schema:
`string taskType, string taskHash, string description, uint64 timestamp`.
The `taskHash` is a keccak256 of the task content so the attestation is
verifiable without exposing the full content. References the agent identity
attestation via `refUID`.

**Verification** — read any attestation by UID. Returns attester, recipient,
schema, data, timestamp, revocation status. No gas required.

---

## Workflow

### First run: register agent identity

```
/attest identity --name "hermes-main" --owner 0xYOUR_ADDRESS
```

This registers the agent identity schema (if not already registered) and
creates an identity attestation. The UID is saved to `~/.hermes/memory/`
and printed to stdout.

### Attest to a completed task

```
/attest task --type "hackathon-submission" \
  --description "Submitted bounty skill to Hermes Skills Hub" \
  --content-hash "auto"
```

If `--content-hash auto`, the script hashes the description. You can also
pass a specific hash. The attestation references the agent identity UID
stored in memory.

### Verify any attestation

```
/attest verify --uid 0xabc123...
```

Returns the full attestation record. No wallet or gas needed.

### List agent's attestations

```
/attest list --address 0xYOUR_ADDRESS
```

Queries EAS GraphQL for all attestations made by or to the address.

---

## Running the scripts

```bash
# Install dependencies (once)
cd ~/.hermes/skills/attest
npm install

# Register agent identity
node scripts/attest.js identity \
  --name "hermes-main" \
  --owner 0xYOUR_ADDRESS

# Create task attestation
node scripts/attest.js task \
  --type "deploy" \
  --description "Deployed tempo-meter to testnet"

# Verify
node scripts/attest.js verify \
  --uid 0x...

# List
node scripts/attest.js list \
  --address 0x...
```

---

## Schemas

Two schemas are defined in `schemas/`:

**Agent Identity** (`schemas/agent-identity.json`):
```
address owner, string agentName, string version, string platform
```

**Task Completion** (`schemas/task-completion.json`):
```
string taskType, bytes32 taskHash, string description, uint64 timestamp
```

Both schemas are registered on-demand. If the schema already exists (same
fields), EAS returns the existing UID. Schema UIDs are cached locally in
`~/.hermes/skills/attest/.schema-cache.json`.

---

## Networks

| Network   | EAS Contract | SchemaRegistry | Explorer |
|-----------|-------------|----------------|----------|
| Sepolia   | `0xC2679fBD37d54388Ce493F1DB75320D236e1815e` | `0x0a7E2Ff54e76B8E6659aedc9103FB21c038050D0` | easscan.org |
| Ethereum  | `0xA1207F3BBa224E2c9c3c6D5aF63D816e64D54892` | `0xA7b39296258348C78294F95B872b282326A97BDF` | easscan.org |
| Optimism  | `0x4200000000000000000000000000000000000021` | `0x4200000000000000000000000000000000000020` | optimism.easscan.org |
| Base      | `0x4200000000000000000000000000000000000021` | `0x4200000000000000000000000000000000000020` | base.easscan.org |
| Arbitrum  | `0xbD75f629A22Dc1ceD33dDA0b68c546A1c035c458` | `0xA310da9c5B885E7fb3fbA9D66E9Ba6Df512b78eB` | arbitrum.easscan.org |

Set via `ATTEST_NETWORK` env var or `--network` flag.

---

## Memory integration

After each attestation, the UID and metadata are appended to
`~/.hermes/memory/attestations.json`:

```json
[
  {
    "uid": "0xabc...",
    "type": "identity",
    "schema": "0xdef...",
    "network": "sepolia",
    "timestamp": 1714500000,
    "description": "Agent identity: hermes-main"
  }
]
```

Hermes can read this file to reference past attestations in conversation.

---

## Configuration

```bash
# .env in ~/.hermes/skills/attest/
ATTEST_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
ATTEST_PRIVATE_KEY=0x...
ATTEST_NETWORK=sepolia
```

For testnet, the public Sepolia RPC works fine. For mainnet or L2s,
use Alchemy, QuickNode, or Infura.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `insufficient funds` | Get Sepolia ETH from a faucet (faucet.quicknode.com) |
| `schema already exists` | Normal — EAS deduplicates schemas. The existing UID is used. |
| `nonce too low` | Wait for pending tx to confirm, or restart with fresh nonce |
| `ATTEST_PRIVATE_KEY not set` | Export it or add to `.env` in the skill directory |
