<p align="center">
  <img src="assets/readme-hero.svg" alt="SYNAPSE COSMOS 3D-граф знаний" width="100%">
</p>

<h1 align="center">SYNAPSE COSMOS</h1>

<p align="center">
  <a href="./README.md">English</a> · <strong>Русский</strong>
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

Открытый **планетарный 3D-граф знаний**, **Agents Orbit Hub**, **Bento Flow Dashboard**, нативный **Obsidian-плагин + тема `Amber Graphite`** и стартовый LLM Wiki vault для `Claude Code`, `Codex CLI`, `Gemini CLI`, `Hermes` и `OpenClaw`.

## Что внутри

- **Планетарный 3D-граф (`WebGL2 / Three.js`):** орбитальные кольца, кластеры заметок, кривые связи Безье, `ZOOM FAR / MID / CLOSE` и режим `Cinema Orbit`.
- **Agents Orbit Hub:** круговой хаб 6 отделов с активными агентами и живой телеметрией.
- **Нативный плагин для Obsidian (`dist-plugin/`):** работает внутри Obsidian (`ItemView`) поверх локального Markdown-волта (`[[wikilinks]]`, YAML frontmatter, захват в `00_Inbox/`).
- **Тема Obsidian (`obsidian-theme/`):** тёмный графит + холодная сталь + янтарный акцент + пресеты HUD (`Cosmic Violet`, `Arctic Ice`, `Clair Paper`).
- **Стартовый vault (`starter-vault/`, `AGENTS.md`, `SKILL.md`):** стандартная структура PARA + LLM Wiki.

## Быстрый старт и установка в Obsidian

```bash
npm install
npm test
npm run build
npm run export-vault -- /path/to/your/ObsidianVault
npm run install-vault -- /path/to/your/ObsidianVault
npm run dev
```

Готовые архивы плагина и веб-сборки доступны в [GitHub Releases](https://github.com/LookForExcuses/synapse-cosmos/releases/latest).

## Автор и лицензия

**Олег Гапонов ([@LookForExcuses](https://github.com/LookForExcuses))** · [labsnotes.xyz](https://labsnotes.xyz) · [Telegram @aidevsecopsbot](https://t.me/aidevsecopsbot) · [X @ViceBuilder](https://x.com/ViceBuilder).

[MIT](./LICENSE) © 2026 [Oleg Gaponov (@LookForExcuses)](https://github.com/LookForExcuses)
