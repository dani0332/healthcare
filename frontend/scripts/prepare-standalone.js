const { cpSync, existsSync, mkdirSync, rmSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const standalone = join(root, '.next', 'standalone');

function replaceDirectory(source, destination) {
  if (!existsSync(source)) return;
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(destination, { recursive: true });
  cpSync(source, destination, { recursive: true });
}

if (!existsSync(standalone)) {
  throw new Error('Standalone build output is missing. Run next build first.');
}

replaceDirectory(join(root, '.next', 'static'), join(standalone, '.next', 'static'));
replaceDirectory(join(root, 'public'), join(standalone, 'public'));

console.log('[prepare-standalone] Copied static and public assets into the standalone bundle.');
