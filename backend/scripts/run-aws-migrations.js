require('dotenv').config();

const path = require('path');
const { DataSource } = require('typeorm');

function read(name, fallbackName) {
  return process.env[name] || (fallbackName ? process.env[fallbackName] : undefined);
}

function sslConfig() {
  return String(read('DATABASE_SSL', 'DB_SSL')).toLowerCase() === 'true'
    ? { rejectUnauthorized: false }
    : false;
}

async function main() {
  const ds = new DataSource({
    type: 'postgres',
    host: read('DATABASE_HOST', 'DB_HOST'),
    port: Number(read('DATABASE_PORT', 'DB_PORT') || 5432),
    username: read('DATABASE_USERNAME', 'DB_USERNAME'),
    password: read('DATABASE_PASSWORD', 'DB_PASSWORD'),
    database: read('DATABASE_NAME', 'DB_NAME'),
    ssl: sslConfig(),
    entities: [path.join(process.cwd(), 'dist/**/*.entity.js')],
    migrations: [path.join(process.cwd(), 'dist/src/database/migrations/*.js')],
    migrationsRun: false,
    extra: {
      connectionTimeoutMillis: 30000,
    },
  });

  await ds.initialize();
  const migrations = await ds.runMigrations({ transaction: 'all' });
  console.log(
    JSON.stringify(
      {
        ok: true,
        applied_count: migrations.length,
        applied: migrations.map((migration) => migration.name),
      },
      null,
      2,
    ),
  );
  await ds.destroy();
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, code: error.code, message: error.message }, null, 2));
  process.exitCode = 1;
});
