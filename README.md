# attest

A [Hermes Agent](https://github.com/NousResearch/hermes-agent) skill for onchain attestations via [EAS](https://attest.org).

The agent can register its own identity onchain, create proof-of-work attestations for completed tasks, verify third-party attestations, and store all UIDs in memory for future reference.

Works on Sepolia (default), Ethereum, Optimism, Base, and Arbitrum.

```
$ node scripts/attest.mjs task \
    --type "hackathon-submission" \
    --description "Submitted bounty skill to Hermes Skills Hub"

Creating task attestation (type: hackathon-submission)...
Task attestation created: 0x7a3f...
Explorer: https://easscan.org/attestation/view/0x7a3f...
```

---

## Install

```bash
git clone https://github.com/Zhekinmaksim/attest ~/.hermes/skills/attest
cd ~/.hermes/skills/attest
npm install
```

Create `.env`:

```
ATTEST_PRIVATE_KEY=0x...
ATTEST_NETWORK=sepolia
```

For testnet, get Sepolia ETH from any faucet. No API key needed — public RPC works.

---

## Commands

**Register agent identity** (once):

```bash
node scripts/attest.mjs identity \
  --name "hermes-main" \
  --owner 0xYOUR_ADDRESS
```

Creates an onchain attestation that this agent exists and is controlled by the given address. The attestation UID becomes the agent's identity root — all subsequent task attestations reference it.

**Attest to a task**:

```bash
node scripts/attest.mjs task \
  --type "deploy" \
  --description "Deployed tempo-meter to Arc testnet"
```

Creates a task completion attestation with a keccak256 hash of the description for verifiability. Automatically references the agent identity attestation via `refUID`.

**Verify any attestation** (no wallet needed):

```bash
node scripts/attest.mjs verify --uid 0xabc...
```

Returns attester, recipient, schema, timestamp, revocation status, and explorer link.

**List attestations for an address**:

```bash
node scripts/attest.mjs list --address 0x...
```

Queries the EAS GraphQL API for up to 25 most recent attestations.

---

## Schemas

| Schema | Fields | Purpose |
|---|---|---|
| Agent Identity | `address owner, string agentName, string version, string platform` | Proves the agent exists and who controls it |
| Task Completion | `string taskType, bytes32 taskHash, string description, uint64 timestamp` | Proves the agent did specific work |

Schemas are registered on first use. If the schema already exists on the target chain, the existing UID is reused. Schema UIDs are cached locally in `.schema-cache.json`.

---

## Memory

Every attestation UID is saved to `~/.hermes/memory/attestations.json`. Hermes reads this file to reference past attestations in conversation.

```json
[
  {
    "uid": "0xabc...",
    "type": "identity",
    "network": "sepolia",
    "timestamp": 1714500000,
    "description": "Agent identity: hermes-main"
  }
]
```

---

## Networks

Sepolia (default), Ethereum, Optimism, Base, Arbitrum. Set via `ATTEST_NETWORK` env var.

All EAS contract addresses are hardcoded per the official EAS deployment list.

---

## Why

AI agents need onchain identity. The agent identity niche is growing fast — IETF is drafting capability attestation extensions for agents, AIS-1 just launched on Base, and OASIS published an Agentic IAM framework in April 2026. EAS is the credibly neutral base layer for all of this.

This skill is a starting point. A Hermes agent that can prove who it is and what it did.

---

## Requirements

- Node.js 18+
- Hermes Agent v0.9+
- Sepolia ETH (for testnet attestations)

---

## License

MIT — [Zhekinmaksim](https://github.com/Zhekinmaksim)
