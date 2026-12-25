import fs from 'node:fs';
import path from 'node:path';

/**
 * Exports a local Obsidian vault's Markdown files into public/vault-snapshot.json
 * so the web demo can visualize real user notes without any external server.
 */
const targetVault = process.argv[2] || '/Users/oleggaponov/Documents/Main_Obsidian';
const outPath = path.resolve('public/vault-snapshot.json');

if (!fs.existsSync(targetVault)) {
  console.error(`Vault directory not found: ${targetVault}`);
  process.exit(1);
}

// Lightweight TS-free inline export using dynamic vite/tsx or direct compilation:
// Use esbuild to evaluate the TS indexer cleanly on Node.
import esbuild from 'esbuild';

const bundle = await esbuild.build({
  stdin: {
    contents: `
      import fs from 'node:fs';
      import path from 'node:path';
      import { buildVaultSnapshot, parseMarkdownNote } from './src/core/vaultIndexer.ts';
      import { createDemoVaultSnapshot } from './src/core/demoVault.ts';

      function walk(dir, baseDir) {
        const results = [];
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (entry.name.startsWith('.')) continue;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            results.push(...walk(full, baseDir));
          } else if (entry.name.endsWith('.md')) {
            const rel = path.relative(baseDir, full);
            const stat = fs.statSync(full);
            const content = fs.readFileSync(full, 'utf8');
            results.push(parseMarkdownNote(rel, content, stat.mtime.toISOString().slice(0, 10)));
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
      console.log('Exported', snapshot.notes.length, 'notes and', snapshot.edges.length, 'links to', ${JSON.stringify(outPath)});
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
