<p align="center">
  <img src="assets/readme-hero.svg" alt="SYNAPSE COSMOS 3D Knowledge Graph" width="100%">
</p>

<h1 align="center">SYNAPSE COSMOS</h1>

<p align="center">
  <strong>English</strong> · <a href="./README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="https://github.com/LookForExcuses/synapse-cosmos/releases/latest"><img src="https://img.shields.io/badge/release-v0.1.0-F59E0B?style=flat-square&labelColor=0D1117" alt="Release v0.1.0"></a>
  <a href="https://github.com/LookForExcuses/synapse-cosmos/releases"><img src="https://img.shields.io/github/downloads/LookForExcuses/synapse-cosmos/total?style=flat-square&label=downloads&color=34D399&labelColor=0D1117" alt="GitHub Downloads"></a>
  <a href="https://github.com/LookForExcuses/synapse-cosmos/actions/workflows/ci.yml"><img src="https://github.com/LookForExcuses/synapse-cosmos/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/Three.js-WebGL2-94A3B8?style=flat-square&labelColor=0D1117" alt="Three.js WebGL2">
  <img src="https://img.shields.io/badge/Obsidian-Plugin_%2B_Theme-7C3AED?style=flat-square&labelColor=0D1117" alt="Obsidian Plugin & Theme">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-64748B?style=flat-square&labelColor=0D1117" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://t.me/aidevsecopsbot"><img src="https://img.shields.io/badge/Telegram-@aidevsecopsbot-26A5E4?style=flat-square&logo=telegram&logoColor=white&labelColor=0D1117" alt="Telegram"></a>
  <a href="https://x.com/ViceBuilder"><img src="https://img.shields.io/badge/X_(Twitter)-@ViceBuilder-F8FAFC?style=flat-square&logo=x&logoColor=white&labelColor=0D1117" alt="X @ViceBuilder"></a>
  <a href="https://www.youtube.com/@SynapseAIBlog"><img src="https://img.shields.io/badge/YouTube-SYNAPSE_%2F%2F_AI_%26_Web3-FF0000?style=flat-square&logo=youtube&logoColor=white&labelColor=0D1117" alt="YouTube SYNAPSE"></a>
  <a href="https://www.youtube.com/@achtoesli-days"><img src="https://img.shields.io/badge/YouTube-%D0%A7%D1%82%D0%BE_%D0%95%D1%81%D0%BB%D0%B8%3F-FF0000?style=flat-square&logo=youtube&logoColor=white&labelColor=0D1117" alt="YouTube Что Если?"></a>
  <a href="https://www.instagram.com/synapsai_dev/"><img src="https://img.shields.io/badge/Instagram-@synapsai__dev-E4405F?style=flat-square&logo=instagram&logoColor=white&labelColor=0D1117" alt="Instagram"></a>
</p>

Open-source **Planetary 3D Knowledge Graph**, **Agents Orbit Hub**, **Bento Flow Dashboard**, and **Obsidian Theme + LLM Wiki Kit** — built so humans enjoy taking notes and external AI agents (`Claude Code`, `Codex CLI`, `Gemini CLI`, `Hermes`, `OpenClaw`) can deploy and maintain a living Second Brain out of the box.

## What Is Inside

- **WebGL2 / Three.js Planetary Graph (`Planetary` mode):** concentric orbital rings, Fibonacci-spiral note clusters, central glowing 3D polyhedron core, curved Bezier filaments with blazing hover beams, `ZOOM FAR / MID / CLOSE`, and `Cinema Orbit` auto-tour.
- **Agents Orbit Hub (`Agents Orbit` mode):** circular 6-department hub showing active agents, models, and live vault telemetry.
- **Obsidian Native Plugin (`dist-plugin/`):** runs directly inside Obsidian (`ItemView`) over your local Markdown vault (`[[wikilinks]]`, YAML frontmatter, `review_due`), with 1-click note opening and `00_Inbox/` capture.
- **Obsidian Theme (`obsidian-theme/`):** dark graphite + cold steel + amber core (`Amber Graphite`) plus instant HUD presets (`Cosmic Violet`, `Arctic Ice`, `Clair Paper`).
- **Agent-Ready Starter Vault (`starter-vault/`, `AGENTS.md`, `SKILL.md`):** standardized PARA + LLM Wiki layout (`00_Inbox`, `10_Projects`, `20_Areas`, `30_Wiki`, `90_Archive`, `99_Templates`).

## Quick Start

```bash
npm install
npm test
npm run build
npm run dev
```

### Visualize Your Own Obsidian Vault in the Browser

```bash
npm run export-vault -- /path/to/your/ObsidianVault
npm run dev
```

### Install Plugin & Theme Into Any Obsidian Vault

```bash
npm run build:plugin
npm run install-vault -- /path/to/your/ObsidianVault
```

*(Prebuilt `synapse-cosmos-obsidian-plugin-v0.1.0.zip` and `synapse-cosmos-web-v0.1.0.zip` bundles are available on [GitHub Releases](https://github.com/LookForExcuses/synapse-cosmos/releases/latest).)*

## Author & License

Built by **Oleg Gaponov ([@LookForExcuses](https://github.com/LookForExcuses)) · SYNAPSE // AI & Web3** — [labsnotes.xyz](https://labsnotes.xyz) · [Telegram @aidevsecopsbot](https://t.me/aidevsecopsbot) · [X @ViceBuilder](https://x.com/ViceBuilder).

[MIT](./LICENSE) © 2026 [Oleg Gaponov (@LookForExcuses)](https://github.com/LookForExcuses)
