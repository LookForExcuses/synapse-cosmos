import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

/**
 * Exports a local Obsidian vault's Markdown files into public/vault-snapshot.json
 * so the web demo can visualize real user notes without any external server.
 *
 * Usage:
 *   node scripts/export-vault.mjs [vaultPath] [--exclude-dir=Dir1,Dir2] [--exclude-tag=tag1,tag2]
 */
const DEFAULT_EXCLUDED_DIRS = ['Private', 'Secrets', 'Credentials', 'Archive/Private', '.obsidian', '.trash'];
const DEFAULT_EXCLUDED_TAGS = ['private', 'secret', 'confidential'];

function parseArgs(argv) {
  let vaultArg = '';
  const excludeDirs = [...DEFAULT_EXCLUDED_DIRS];
  const excludeTags = [...DEFAULT_EXCLUDED_TAGS];

  for (const arg of argv) {
    if (arg.startsWith('--exclude-dir=')) {
      excludeDirs.push(
        ...arg
          .slice('--exclude-dir='.length)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      );
    } else if (arg.startsWith('--exclude-tag=')) {
      excludeTags.push(
        ...arg
          .slice('--exclude-tag='.length)
          .split(',')
          .map((s) => s.trim().replace(/^#/, '').toLowerCase())
          .filter(Boolean)
      );
    } else if (!arg.startsWith('--') && !vaultArg) {
      vaultArg = arg;
    }
  }

  return {
    targetVault: vaultArg || '/Users/oleggaponov/Documents/Main_Obsidian',
    excludeDirs: [...new Set(excludeDirs)],
    excludeTags: [...new Set(excludeTags.map((t) => t.toLowerCase()))],
  };
}

const { targetVault, excludeDirs, excludeTags } = parseArgs(process.argv.slice(2));
const outPath = path.resolve('public/vault-snapshot.json');

if (!fs.existsSync(targetVault)) {
  console.error(`Vault directory not found: ${targetVault}`);
  process.exit(1);
}

console.warn(
  `[WARNING] Exporting vault "${targetVault}" to ${outPath}.\n` +
    `          Do NOT commit or publish public/vault-snapshot.json if your vault contains sensitive notes.\n` +
    `          Excluded dirs: ${excludeDirs.join(', ')}\n` +
    `          Excluded tags: ${excludeTags.map((t) => `#${t}`).join(', ')}`
);

// Lightweight TS-free inline export using dynamic vite/tsx or direct compilation:
// Use esbuild to evaluate the TS indexer cleanly on Node.
const bundle = await esbuild.build({
  stdin: {
    contents: `
      import fs from 'node:fs';
      import path from 'node:path';
      import { buildVaultSnapshot, parseMarkdownNote } from './src/core/vaultIndexer.ts';
      import { createDemoVaultSnapshot } from './src/core/demoVault.ts';

      const excludedDirs = ${JSON.stringify(excludeDirs)};
      const excludedTags = new Set(${JSON.stringify(excludeTags)});

      function isExcludedPath(relPath) {
        const normalized = relPath.split(path.sep).join('/');
        const segments = normalized.split('/');
        return excludedDirs.some((dir) => {
          const clean = dir.replace(/^\\/+|\\/+$/g, '');
          if (!clean) return false;
          if (clean.includes('/')) {
            return normalized === clean || normalized.startsWith(clean + '/');
          }
          return segments.includes(clean);
        });
      }

      function hasExcludedTag(note, rawContent) {
        if (note.frontmatter?.private === true || note.frontmatter?.secret === true) {
          return true;
        }
        const tags = Array.isArray(note.tags) ? note.tags : [];
        for (const tag of tags) {
          const clean = String(tag).replace(/^#/, '').toLowerCase();
          if (excludedTags.has(clean)) return true;
        }
        for (const tag of excludedTags) {
          const tagRe = new RegExp('(^|\\\\s)#' + tag.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&') + '(\\\\b|\\\\s|$)', 'i');
          if (tagRe.test(rawContent)) return true;
        }
        return false;
      }

      let skippedPrivate = 0;

      function walk(dir, baseDir) {
        const results = [];
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (entry.name.startsWith('.')) continue;
          const full = path.join(dir, entry.name);
          const rel = path.relative(baseDir, full);
          if (isExcludedPath(rel)) {
            skippedPrivate += 1;
            continue;
          }
          if (entry.isDirectory()) {
            results.push(...walk(full, baseDir));
          } else if (entry.name.endsWith('.md')) {
            const stat = fs.statSync(full);
            const content = fs.readFileSync(full, 'utf8');
            const parsed = parseMarkdownNote(rel, content, stat.mtime.toISOString().slice(0, 10));
            if (hasExcludedTag(parsed, content)) {
              skippedPrivate += 1;
              continue;
            }
            results.push(parsed);
          }
        }
        return results;
      }

      const raw = walk(${JSON.stringify(targetVault)}, ${JSON.stringify(targetVault)});
      const demo = createDemoVaultSnapshot();
      const snapshot = buildVaultSnapshot(raw, {
        vaultName: path.basename(${JSON.stringify(targetVault)}),
        departments: demo.departments,
      });
      fs.mkdirSync(path.dirname(${JSON.stringify(outPath)}), { recursive: true });
      fs.writeFileSync(${JSON.stringify(outPath)}, JSON.stringify(snapshot, null, 2));
      console.log('Exported', snapshot.notes.length, 'notes and', snapshot.edges.length, 'links to', ${JSON.stringify(outPath)}, '(skipped private entries:', skippedPrivate + ')');
    `,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});

const code = bundle.outputFiles[0].text;
const modUrl = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
await import(modUrl);
