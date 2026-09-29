require('dotenv').config();

const path = require('path');
const { DataSource } = require('typeorm');

/**
 * Reports which migrations are pending, without applying anything.
 *
 * The deploy pipeline runs this before and after `run-aws-migrations.js`: before, so the log
 * shows exactly what is about to change; after, to prove the database ended up where the
 * build expects.
 *
 * It also catches the case nothing else does — a database that is *ahead* of the build.
 * That happens when a newer release migrates and is then rolled back: the schema has moved
 * on, but the older code being deployed knows nothing about it. Shipping into that silently
 * is how you get columns the entities do not map and errors far from the cause.
 *
 * Exit codes: 0 = safe to proceed (with or without pending migrations), 1 = could not
 * determine, 2 = database is ahead of this build.
 */

function read(name, fallbackName) {
  return process.env[name] || (fallbackName ? process.env[fallbackName] : undefined);
}

function sslConfig() {
  return String(read('DATABASE_SSL', 'DB_SSL')).toLowerCase() === 'true'
    ? { rejectUnauthorized: false }
    : false;
}

/**
 * Not every migration declares an explicit `name` property — three of the older ones do not.
 * TypeORM resolves those from the class name, and this must match exactly, or a migration
 * with no `name` reads as undefined, never matches what the `migrations` table recorded, and
 * the database looks like it is ahead of the build when it is perfectly in step.
 */
function migrationName(migration) {
  return migration.name || (migration.constructor && migration.constructor.name) || null;
}

/** Migration classes are named `<Description><timestamp>`; the timestamp decides order. */
function timestampOf(name) {
  const match = /(\d{13,})$/.exec(name);
  return match ? Number(match[1]) : 0;
}

async function main() {
  const dataSource = new DataSource({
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
    extra: { connectionTimeoutMillis: 30000 },
  });

  await dataSource.initialize();

  try {
    // Every migration this build carries, in the order TypeORM would apply them.
    const available = dataSource.migrations
      .map(migrationName)
      .filter(Boolean)
      .sort((a, b) => timestampOf(a) - timestampOf(b));

    if (available.length !== dataSource.migrations.length) {
      throw new Error(
        `Could not resolve a name for ${dataSource.migrations.length - available.length} migration(s); refusing to guess.`,
      );
    }

    // The migrations table does not exist on a database that has never been migrated.
    const hasTable = await dataSource.query(
      "SELECT to_regclass('public.migrations') IS NOT NULL AS present",
    );

    const executed = hasTable[0] && hasTable[0].present
      ? (await dataSource.query('SELECT name FROM migrations ORDER BY timestamp ASC')).map((row) => row.name)
      : [];

    const executedSet = new Set(executed);
    const availableSet = new Set(available);

    const pending = available.filter((name) => !executedSet.has(name));
    const unknownToBuild = executed.filter((name) => !availableSet.has(name));

    const report = {
      ok: unknownToBuild.length === 0,
      database_initialised: executed.length > 0,
      applied_count: executed.length,
      pending_count: pending.length,
      pending,
      // Present in the database but absent from this build: the database is ahead.
      unknown_to_this_build: unknownToBuild,
    };

    console.log(JSON.stringify(report, null, 2));

    if (unknownToBuild.length > 0) {
      console.error(
        `\nThe database has ${unknownToBuild.length} migration(s) this build does not contain. ` +
          'It is ahead of the code being deployed — most likely a newer release was rolled back. ' +
          'Deploying over it risks entities that no longer match the schema.',
      );
      process.exitCode = 2;
      return;
    }

    if (pending.length > 0) {
      console.error(`\n${pending.length} migration(s) pending:\n  ${pending.join('\n  ')}`);
    } else {
      console.error('\nSchema is up to date; no migrations to apply.');
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, code: error.code, message: error.message }, null, 2));
  process.exitCode = 1;
});
