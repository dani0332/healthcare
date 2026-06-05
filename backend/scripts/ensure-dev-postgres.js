const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { Client } = require('pg');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const PG_BIN_DIR = process.env.KINCARE_PG_BIN_DIR || 'C:\\Program Files\\PostgreSQL\\18\\bin';
const DEV_PG_PORT = Number(process.env.KINCARE_DEV_PG_PORT || 5433);
const DEV_PG_HOST = process.env.KINCARE_DEV_PG_HOST || '127.0.0.1';
const DEV_PG_USER = process.env.KINCARE_DEV_PG_USER || 'postgres';
const DEV_PG_DB = process.env.KINCARE_DEV_PG_DB || 'postgres';
const ENABLE_LOCAL_BOOTSTRAP = (process.env.KINCARE_BOOTSTRAP_LOCAL_POSTGRES || '').toLowerCase() === 'true';
const DATA_DIR = path.resolve(__dirname, '..', '.dev-postgres');
const LOG_FILE = path.join(DATA_DIR, 'postgres.log');

function getConfiguredDatabaseTarget() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      return {
        source: 'url',
        host: parsed.hostname,
        port: Number(parsed.port || 5432),
      };
    } catch {
      return null;
    }
  }

  const host = process.env.DATABASE_HOST?.trim();
  const port = Number(process.env.DATABASE_PORT || 5432);
  if (host) {
    return {
      source: 'parts',
      host,
      port,
    };
  }

  return null;
}

function isLocalDevPostgresTarget(target) {
  if (!target) {
    return false;
  }

  const normalizedHost = target.host?.toLowerCase();
  return (
    (normalizedHost === DEV_PG_HOST.toLowerCase() ||
      normalizedHost === 'localhost' ||
      normalizedHost === '127.0.0.1') &&
    target.port === DEV_PG_PORT
  );
}

function binaryPath(name) {
  return path.join(PG_BIN_DIR, name);
}

function runBinary(file, args) {
  const result = spawnSync(file, args, {
    encoding: 'utf8',
    windowsHide: true,
  });

  if (result.status !== 0) {
    const stderr = result.stderr?.trim();
    const stdout = result.stdout?.trim();
    const details = [stderr, stdout].filter(Boolean).join('\n');
    throw new Error(`${path.basename(file)} failed${details ? `:\n${details}` : ''}`);
  }
}

async function canConnect() {
  const client = new Client({
    host: DEV_PG_HOST,
    port: DEV_PG_PORT,
    user: DEV_PG_USER,
    database: DEV_PG_DB,
    connectionTimeoutMillis: 1000,
  });

  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

async function waitForConnection(timeoutMs = 15000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (await canConnect()) {
      return true;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return false;
}

async function main() {
  if (!ENABLE_LOCAL_BOOTSTRAP) {
    return;
  }

  const configuredTarget = getConfiguredDatabaseTarget();

  if (configuredTarget && !isLocalDevPostgresTarget(configuredTarget)) {
    console.log(
      `[dev-postgres] Skipping local PostgreSQL bootstrap because .env is configured for ${configuredTarget.host}:${configuredTarget.port}.`,
    );
    return;
  }

  if (await canConnect()) {
    console.log(`[dev-postgres] PostgreSQL already running on ${DEV_PG_HOST}:${DEV_PG_PORT}.`);
    return;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  const pgVersionFile = path.join(DATA_DIR, 'PG_VERSION');
  if (!fs.existsSync(pgVersionFile)) {
    console.log('[dev-postgres] Initializing local PostgreSQL cluster...');
    runBinary(binaryPath('initdb.exe'), ['-D', DATA_DIR, '-U', DEV_PG_USER, '-A', 'trust', '--no-instructions']);
  }

  console.log(`[dev-postgres] Starting local PostgreSQL cluster on ${DEV_PG_HOST}:${DEV_PG_PORT}...`);
  runBinary(binaryPath('pg_ctl.exe'), ['-D', DATA_DIR, '-l', LOG_FILE, '-o', `-p ${DEV_PG_PORT} -h ${DEV_PG_HOST}`, 'start']);

  const ready = await waitForConnection();
  if (!ready) {
    throw new Error(`[dev-postgres] PostgreSQL did not become ready on ${DEV_PG_HOST}:${DEV_PG_PORT}.`);
  }

  console.log(`[dev-postgres] PostgreSQL is ready on ${DEV_PG_HOST}:${DEV_PG_PORT}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
