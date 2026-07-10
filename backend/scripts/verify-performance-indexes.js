require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const REQUIRED_INDEXES = [
  { name: 'IDX_care_profiles_owner_deleted_created', area: 'dashboard profile lookup' },
  { name: 'IDX_medications_profile_deleted_created', area: 'dashboard medication lookup' },
  { name: 'IDX_medication_doses_medication_id_scheduled_date', area: 'dashboard medication dose lookup' },
  { name: 'IDX_appointments_profile_date_deleted', area: 'dashboard appointment lookup' },
  { name: 'IDX_appointments_profile_status_date', area: 'appointment filtering' },
  { name: 'IDX_todos_profile_status_due', area: 'task status/due lookup' },
  { name: 'IDX_todos_assigned_profile_id', area: 'assigned task lookup' },
  { name: 'IDX_vitals_profile_type_time', area: 'vitals trend lookup' },
  { name: 'IDX_documents_profile_created_deleted', area: 'document listing lookup' },
  { name: 'IDX_contacts_owner_category_favorite', area: 'contact listing lookup' },
  { name: 'IDX_contacts_profile_favorite', area: 'profile contact lookup' },
  { name: 'IDX_bills_profile_due_status', area: 'bill due/status lookup' },
  { name: 'IDX_bills_profile_paid_date', area: 'bill paid-date lookup' },
  { name: 'IDX_ai_conversations_user_role_created', area: 'AI conversation lookup' },
  { name: 'IDX_ai_conversations_profile_created', area: 'profile AI conversation lookup' },
];

function readEnv(name, fallbackName) {
  return process.env[name] || (fallbackName ? process.env[fallbackName] : undefined);
}

function sslConfig() {
  return String(readEnv('DATABASE_SSL', 'DB_SSL')).toLowerCase() === 'true'
    ? { rejectUnauthorized: false }
    : false;
}

function connectionConfig() {
  return {
    host: readEnv('DATABASE_HOST', 'DB_HOST'),
    port: Number(readEnv('DATABASE_PORT', 'DB_PORT') || 5432),
    user: readEnv('DATABASE_USERNAME', 'DB_USERNAME'),
    password: readEnv('DATABASE_PASSWORD', 'DB_PASSWORD'),
    database: readEnv('DATABASE_NAME', 'DB_NAME'),
    ssl: sslConfig(),
    connectionTimeoutMillis: Number(readEnv('DATABASE_CONNECTION_TIMEOUT_MS', 'DB_CONNECTION_TIMEOUT_MS') || 30000),
  };
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(fullPath);
    if (entry.isFile() && /\.(ts|js)$/.test(entry.name)) return [fullPath];
    return [];
  });
}

function verifyMigrationDefinitions() {
  const sourceDirs = [
    path.join(process.cwd(), 'src', 'database', 'migrations'),
    path.join(process.cwd(), 'src', 'database'),
  ];
  const sourceText = sourceDirs
    .flatMap(listFiles)
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');

  return REQUIRED_INDEXES.map((index) => ({
    ...index,
    present: sourceText.includes(index.name),
  }));
}

async function verifyDatabaseIndexes() {
  const client = new Client(connectionConfig());
  await client.connect();
  const { rows } = await client.query(
    `select indexname from pg_indexes where schemaname = 'public' and indexname = any($1::text[])`,
    [REQUIRED_INDEXES.map((index) => index.name)],
  );
  await client.end();

  const existing = new Set(rows.map((row) => row.indexname));
  return REQUIRED_INDEXES.map((index) => ({
    ...index,
    present: existing.has(index.name),
  }));
}

async function main() {
  const checkDatabase = String(process.env.PERFORMANCE_INDEX_CHECK_DATABASE || '').toLowerCase() === 'true';
  const startedAt = Date.now();
  const results = checkDatabase ? await verifyDatabaseIndexes() : verifyMigrationDefinitions();
  const missing = results.filter((index) => !index.present);
  const payload = {
    ok: missing.length === 0,
    mode: checkDatabase ? 'database' : 'migration-definitions',
    checked: results.length,
    elapsed_ms: Date.now() - startedAt,
    missing,
    indexes: results,
  };

  console.log(JSON.stringify(payload, null, 2));
  if (!payload.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, message: error.message }, null, 2));
  process.exitCode = 1;
});
