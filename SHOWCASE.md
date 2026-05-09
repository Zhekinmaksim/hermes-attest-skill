# Showcase — attest skill for Hermes Agent

## Twitter thread

---

1/5

Built a Hermes skill that gives AI agents onchain identity.

The agent registers itself on Ethereum Attestation Service,
creates proof-of-work attestations for completed tasks,
and can verify any third-party attestation.

All through EAS — open source, tokenless, deployed on 5 chains.

---

2/5

Two schemas. One for identity, one for work.

Agent Identity:
  address owner, string agentName, string version, string platform

Task Completion:
  string taskType, bytes32 taskHash, string description, uint64 timestamp

taskHash is keccak256 of the content.
Verifiable without exposing the full task.

---

3/5

Why this matters now:

IETF is drafting capability attestation extensions for AI agents.
AIS-1 just went live on Base at Consensus 2026.
OASIS published an Agentic IAM framework last month.

Every autonomous agent will need verifiable identity.
This is the starting point — EAS is the neutral base layer.

---

4/5

Setup:

git clone ... ~/.hermes/skills/attest
cd ~/.hermes/skills/attest && npm install
export ATTEST_PRIVATE_KEY=0x...

node scripts/attest.mjs identity --name "hermes-main" --owner 0xYOU
node scripts/attest.mjs task --type "deploy" --description "Shipped it"

Works on Sepolia, Ethereum, Optimism, Base, Arbitrum.

---

5/5

One script, four commands. identity, task, verify, list.
All UIDs saved to Hermes memory. The agent remembers what it proved.

github.com/Zhekinmaksim/hermes-attest-skill

@NousResearch @eas_eth

---

## Discord post

---

**attest — onchain identity and proof-of-work for Hermes agents**

AI agents need verifiable identity. This skill connects Hermes to
Ethereum Attestation Service (EAS) so your agent can:

- Register its own identity onchain (one-time setup)
- Create task completion attestations (proof of work)
- Verify any attestation by UID (read-only, no gas)
- List attestations by address via EAS GraphQL

**Install**
```
git clone https://github.com/Zhekinmaksim/hermes-attest-skill ~/.hermes/skills/attest
cd ~/.hermes/skills/attest && npm install
echo "ATTEST_PRIVATE_KEY=0x..." > .env
```

**Register identity**
```
node scripts/attest.mjs identity --name "hermes-main" --owner 0xYOU
```

**Attest to work**
```
node scripts/attest.mjs task --type "hackathon" --description "Submitted to ETHGlobal"
```

**Verify**
```
node scripts/attest.mjs verify --uid 0xabc...
```

Works on Sepolia (free), Ethereum, Optimism, Base, Arbitrum.
All attestation UIDs are saved to Hermes memory.

No token. No framework. Just EAS, ethers.js, and one script.

github.com/Zhekinmaksim/hermes-attest-skill
