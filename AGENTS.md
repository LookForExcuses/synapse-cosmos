# AGENTS.md — SYNAPSE Cosmos LLM Wiki Contract

Any AI coding or knowledge agent (Claude Code, Codex, Gemini, Hermes, OpenClaw) operating on this vault MUST follow these rules:

1. **Folder Architecture (PARA + LLM Wiki):**
   - `00_Inbox/` — Raw, unformatted captures, links, voice notes, and drafts.
   - `10_Projects/` — Time-bounded initiatives with explicit deliverables.
   - `20_Areas/` — Ongoing responsibilities (Infrastructure, Content, Finance, Health).
   - `30_Wiki/` — Evergreen synthesized knowledge (`index.md`, `log.md`, `concepts/`, `entities/`, `playbooks/`).
   - `90_Archive/` — Completed or retired items. Never delete raw inbox notes; move or tag `#processed`.
   - `99_Templates/` — Frontmatter and note templates.

2. **Frontmatter Schema (drives the 3D Planetary Graph):**
   ```yaml
   ---
   title: Note Title
   cluster: LLM Wiki
   status: seed # seed | evergreen | archived
   review_due: 2026-12-30 # optional ISO date for Active Recall dues
   tags: [wiki, architecture]
   ---
   ```

3. **Zero-Orphan Linking Discipline:**
   - Every note created in `30_Wiki/` must link to at least 2 existing notes via `[[Wikilinks]]`.
   - Update `30_Wiki/index.md` and append a dated entry to `30_Wiki/log.md` after compiling new wiki pages.
