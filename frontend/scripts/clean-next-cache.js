const fs = require('node:fs');
const path = require('node:path');

const nextDir = path.resolve(__dirname, '..', '.next');

try {
  fs.rmSync(nextDir, { recursive: true, force: true });
  console.log(`[clean-next-cache] Removed ${nextDir}`);
} catch (error) {
  console.warn(
    `[clean-next-cache] Could not remove ${nextDir}: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
}
