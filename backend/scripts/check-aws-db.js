require('dotenv').config();

const path = require('path');
const fs = require('fs');
const { Client } = require('pg');
const { DataSource } = require('typeorm');

function read(name, fallbackName) {
  return process.env[name] || (fallbackName ? process.env[fallbackName] : undefined);
}

function sslConfig() {
  return String(read('DATABASE_SSL', 'DB_SSL')).toLowerCase() === 'true'
    ? { rejectUnauthorized: false }
    : false;
}

function connectionTimeoutMillis() {
  return Number(read('DATABASE_CONNECTION_TIMEOUT_MS', 'DB_CONNECTION_TIMEOUT_MS') || 30000);
}

function coreConfig() {
  return {
    host: read('DATABASE_HOST', 'DB_HOST'),
    port: Number(read('DATABASE_PORT', 'DB_PORT') || 5432),
    user: read('DATABASE_USERNAME', 'DB_USERNAME'),
    password: read('DATABASE_PASSWORD', 'DB_PASSWORD'),
    database: read('DATABASE_NAME', 'DB_NAME'),
    ssl: sslConfig(),
    connectionTimeoutMillis: connectionTimeoutMillis(),
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  };
}

async function checkPg() {
  const started = Date.now();
  const client = new Client(coreConfig());
  await client.connect();
  const { rows } = await client.query(
    'select current_database() as database, current_user as "user", inet_server_addr()::text as server_addr, inet_server_port() as server_port',
  );
  await client.end();

  return {
    elapsed_ms: Date.now() - started,
    ...rows[0],
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetries(label, task, attempts = 5) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = await task();
      return { attempt, result };
    } catch (error) {
      lastError = error;
      console.warn(`[${label}] attempt ${attempt}/${attempts} failed: ${error.code || ''} ${error.message}`);
      if (attempt < attempts) {
        await wait(3000);
      }
    }
  }

  throw lastError;
}

async function checkTypeOrm() {
  const distMigrations = path.join(process.cwd(), 'dist/src/database/migrations');
  const migrationPattern = fs.existsSync(distMigrations)
    ? path.join(distMigrations, '*.js')
    : path.join(process.cwd(), 'src/database/migrations/*.ts');

  const ds = new DataSource({
    type: 'postgres',
    host: read('DATABASE_HOST', 'DB_HOST'),
    port: Number(read('DATABASE_PORT', 'DB_PORT') || 5432),
    username: read('DATABASE_USERNAME', 'DB_USERNAME'),
    password: read('DATABASE_PASSWORD', 'DB_PASSWORD'),
    database: read('DATABASE_NAME', 'DB_NAME'),
    ssl: sslConfig(),
    extra: {
      connectionTimeoutMillis: connectionTimeoutMillis(),
    },
    entities: [path.join(process.cwd(), 'dist/**/*.entity.js')],
    migrations: [migrationPattern],
    migrationsRun: false,
  });

  await ds.initialize();
  const pendingMigrations = await ds.showMigrations();
  const [publicTables] = await ds.query(
    "select count(*)::int as count from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'",
  );
  const tables = await ds.query(
    "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name",
  );
  const migrations = await ds.query(
    "select timestamp, name from migrations order by timestamp desc limit 5",
  ).catch(() => []);
  await ds.destroy();

  return {
    initialized: true,
    pending_migrations: pendingMigrations,
    public_table_count: publicTables.count,
    tables: tables.map((row) => row.table_name),
    recent_migrations: migrations,
  };
}

async function main() {
  const pg = await withRetries('pg', checkPg);
  const typeorm = await withRetries('typeorm', checkTypeOrm);
  console.log(JSON.stringify({ ok: true, pg, typeorm }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, code: error.code, message: error.message }, null, 2));
  process.exitCode = 1;
});
