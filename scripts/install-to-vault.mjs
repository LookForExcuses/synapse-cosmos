import fs from 'node:fs';
import path from 'node:path';

/**
 * Safely installs SYNAPSE Cosmos plugin & theme into any existing Obsidian vault
 * without touching or overwriting existing user notes.
 */
const targetVault = process.argv[2];
if (!targetVault) {
  console.error('Usage: node scripts/install-to-vault.mjs <path-to-obsidian-vault>');
  process.exit(1);
}

const resolvedVault = path.resolve(targetVault);
if (!fs.existsSync(resolvedVault)) {
  console.error(`Target vault does not exist: ${resolvedVault}`);
  process.exit(1);
}

const pluginDist = path.resolve('dist-plugin');
if (!fs.existsSync(path.join(pluginDist, 'main.js'))) {
  console.error('dist-plugin/main.js missing. Run `npm run build:plugin` first.');
  process.exit(1);
}

const obsidianDir = path.join(resolvedVault, '.obsidian');
const pluginTarget = path.join(obsidianDir, 'plugins', 'synapse-cosmos');
const themeTarget = path.join(obsidianDir, 'themes', 'Synapse Cosmos');

fs.mkdirSync(pluginTarget, { recursive: true });
fs.mkdirSync(themeTarget, { recursive: true });

for (const file of ['main.js', 'manifest.json', 'styles.css']) {
  fs.copyFileSync(path.join(pluginDist, file), path.join(pluginTarget, file));
}

fs.copyFileSync('obsidian-theme/manifest.json', path.join(themeTarget, 'manifest.json'));
fs.copyFileSync('obsidian-theme/theme.css', path.join(themeTarget, 'theme.css'));

// Enable plugin in community-plugins.json without removing existing entries.
const communityPath = path.join(obsidianDir, 'community-plugins.json');
let enabled = [];
if (fs.existsSync(communityPath)) {
  try {
    enabled = JSON.parse(fs.readFileSync(communityPath, 'utf8'));
  } catch {
    enabled = [];
  }
}
if (!Array.isArray(enabled)) enabled = [];
if (!enabled.includes('synapse-cosmos')) {
  enabled.push('synapse-cosmos');
  fs.writeFileSync(communityPath, JSON.stringify(enabled, null, 2));
}

console.log(`Installed SYNAPSE Cosmos plugin + theme into ${resolvedVault}`);
console.log('Open Obsidian -> Settings -> Appearance -> Themes -> select "Synapse Cosmos"');
console.log('And enable Community Plugins -> "SYNAPSE Cosmos" if restricted mode is on.');
