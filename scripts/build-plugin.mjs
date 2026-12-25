import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const outDir = path.resolve('dist-plugin');
fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: ['obsidian-plugin/main.ts'],
  bundle: true,
  outfile: path.join(outDir, 'main.js'),
  external: [
    'obsidian',
    'electron',
    '@codemirror/autocomplete',
    '@codemirror/collab',
    '@codemirror/commands',
    '@codemirror/language',
    '@codemirror/lint',
    '@codemirror/search',
    '@codemirror/state',
    '@codemirror/view',
    '@lezer/common',
    '@lezer/highlight',
    '@lezer/lr',
  ],
  format: 'cjs',
  target: 'es2020',
  logLevel: 'info',
  sourcemap: false,
  minify: true,
});

fs.copyFileSync('obsidian-plugin/manifest.json', path.join(outDir, 'manifest.json'));
fs.copyFileSync('src/ui/cosmos.css', path.join(outDir, 'styles.css'));

console.log(`Built Obsidian plugin bundle in ${outDir}`);
