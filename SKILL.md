---
name: synapse-cosmos-deploy
description: Deploy the SYNAPSE Cosmos Obsidian plugin, Amber Graphite theme, and PARA + LLM Wiki structure into any local Obsidian vault.
---

# Deploy SYNAPSE Cosmos to Any Vault

1. Clone or open the `synapse-cosmos` repository and build the plugin bundle:
   ```bash
   npm install && npm run build:plugin
   ```
2. Install non-destructively into the target vault:
   ```bash
   node scripts/install-to-vault.mjs /path/to/vault
   ```
3. Copy `AGENTS.md` and missing folders from `starter-vault/` (`00_Inbox`, `10_Projects`, `20_Areas`, `30_Wiki`, `90_Archive`, `99_Templates`) without overwriting existing notes.
4. Enable **Synapse Cosmos** under Obsidian `Settings -> Appearance -> Themes` and `Settings -> Community Plugins`.
