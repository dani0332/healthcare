import { promises as dns, setDefaultResultOrder } from 'node:dns';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';
import { assertDatabaseEnvironment, ConfigLike, getEnvironment } from './environment';

setDefaultResultOrder('ipv4first');

type DatabaseCoreOptions = {
  type: 'postgres';
  url?: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  database?: string;
  synchronize: boolean;
  logging: boolean;
  migrationsRun: boolean;
  migrations: string[];
  entities: string[];
  subscribers: string[];
  ssl: false | { rejectUnauthorized: boolean };
    extra: {
      connectionTimeoutMillis: number;
      idleTimeoutMillis: number;
      max: number;
      keepAlive: boolean;
      keepAliveInitialDelayMillis: number;
    };
};

function useSourceRuntimeGlobs() {
  return __filename.endsWith('.ts');
}

function resolveGlobPattern(sourcePattern: string, distPattern: string) {
  return useSourceRuntimeGlobs() ? sourcePattern : distPattern;
}

function resolveMigrationPatterns() {
  return useSourceRuntimeGlobs()
    ? ['src/database/migrations/*.ts']
    : ['dist/src/database/migrations/*.js'];
}

function normalizeDatabaseUrl(databaseUrl: string) {
  if (!databaseUrl) {
    return databaseUrl;
  }

  try {
    const url = new URL(databaseUrl);
    url.searchParams.delete('sslmode');
    url.searchParams.delete('ssl');
    url.searchParams.delete('sslaccept');
    url.searchParams.delete('sslrootcert');
    return url.toString();
  } catch {
    return databaseUrl;
  }
}

function withSearchParam(databaseUrl: string, key: string, value: string) {
  try {
    const url = new URL(databaseUrl);
    url.searchParams.set(key, value);
    return url.toString();
  } catch {
    return databaseUrl;
  }
}

function buildPreferredDatabaseUrls(primaryUrl: string, fallbackUrl: string) {
  const env = getEnvironment();
  const candidates: string[] = [];

  if (primaryUrl) {
    candidates.push(primaryUrl);

    try {
      const parsed = new URL(primaryUrl);
      const isSupabasePooler = parsed.hostname.endsWith('.pooler.supabase.com');
      const isSessionPooler = parsed.port === '5432';
      const hasTransactionFlag = parsed.searchParams.get('pgbouncer') === 'true';

      if (isSupabasePooler && isSessionPooler) {
        const runtimePooler = new URL(primaryUrl);
        runtimePooler.port = '6543';
        if (!hasTransactionFlag) {
          runtimePooler.searchParams.set('pgbouncer', 'true');
        }
        candidates.unshift(runtimePooler.toString());
      }
    } catch {
      // Ignore malformed URLs here; validation happens elsewhere.
    }
  }

  if (fallbackUrl) {
    candidates.push(fallbackUrl);
  }

  const timeoutSeconds = Math.max(1, Math.ceil(env.databaseConnectionTimeoutMs / 1000));
  return Array.from(new Set(candidates.map((candidate) => withSearchParam(candidate, 'connect_timeout', String(timeoutSeconds)))));
}

async function resolveDatabaseUrl(config: ConfigLike) {
  const env = getEnvironment();
  const primaryUrl = normalizeDatabaseUrl(config.get<string>('DATABASE_URL') ?? env.databaseUrl);
  const fallbackUrl = normalizeDatabaseUrl(config.get<string>('DATABASE_URL_FALLBACK') ?? '');
  const candidates = buildPreferredDatabaseUrls(primaryUrl, fallbackUrl);

  if (!primaryUrl) {
    return primaryUrl;
  }

  if (candidates.length === 1) {
    return candidates[0];
  }

  for (const candidate of candidates) {
    try {
      const host = new URL(candidate).hostname;
      await dns.lookup(host);
      return candidate;
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: string }).code) : '';

      if (code === 'ENOTFOUND') {
        continue;
      }

      throw error;
    }
  }

  return candidates[0];
}

function createDatabaseCoreOptions(config: ConfigLike): DatabaseCoreOptions {
  assertDatabaseEnvironment(config);

  const env = getEnvironment();
  const databaseUrl = normalizeDatabaseUrl(config.get<string>('DATABASE_URL') ?? env.databaseUrl);
  const sslEnabled = (config.get<string>('DATABASE_SSL') ?? String(env.databaseSsl)).toLowerCase() === 'true';
  const loggingEnabled = (config.get<string>('DATABASE_LOGGING') ?? String(env.databaseLogging)).toLowerCase() === 'true';

  return {
    type: 'postgres',
    url: databaseUrl || undefined,
    host: databaseUrl ? undefined : config.get<string>('DATABASE_HOST') ?? env.databaseHost,
    port: databaseUrl ? undefined : Number(config.get<string>('DATABASE_PORT') ?? env.databasePort),
    username: databaseUrl ? undefined : config.get<string>('DATABASE_USERNAME') ?? env.databaseUsername,
    password: databaseUrl ? undefined : config.get<string>('DATABASE_PASSWORD') ?? env.databasePassword,
    database: databaseUrl ? undefined : config.get<string>('DATABASE_NAME') ?? env.databaseName,
    synchronize: false,
    logging: loggingEnabled,
    // Defaults to true so existing environments are unaffected. Set
    // DATABASE_RUN_MIGRATIONS=false on the ECS app tasks when the deploy pipeline runs
    // migrations as a separate one-off task: otherwise every starting task races the others
    // to apply the same migration, and a bad one takes the whole service down task by task
    // instead of failing a single gate before anything is replaced.
    migrationsRun: (config.get<string>('DATABASE_RUN_MIGRATIONS') ?? 'true').toLowerCase() !== 'false',
    migrations: resolveMigrationPatterns(),
    entities: [resolveGlobPattern('src/**/*.entity.ts', 'dist/**/*.entity.js')],
    subscribers: [resolveGlobPattern('src/**/*.subscriber.ts', 'dist/**/*.subscriber.js')],
    ssl: sslEnabled ? { rejectUnauthorized: false } : false,
    extra: {
      connectionTimeoutMillis: Math.max(1000, env.databaseConnectionTimeoutMs),
      idleTimeoutMillis: 30000,
      max: Math.max(1, env.databasePoolMax),
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    },
  };
}

export function buildDatabaseOptions(config: ConfigService): TypeOrmModuleOptions {
  const { entities: _entities, ...rest } = createDatabaseCoreOptions(config);

  return {
    ...rest,
    autoLoadEntities: true,
    retryAttempts: 10,
    retryDelay: 3000,
  };
}

export async function buildDatabaseOptionsAsync(config: ConfigService): Promise<TypeOrmModuleOptions> {
  const { entities: _entities, url: _url, ...rest } = createDatabaseCoreOptions(config);
  const resolvedUrl = await resolveDatabaseUrl(config);

  return {
    ...rest,
    url: resolvedUrl || undefined,
    host: resolvedUrl ? undefined : rest.host,
    port: resolvedUrl ? undefined : rest.port,
    username: resolvedUrl ? undefined : rest.username,
    password: resolvedUrl ? undefined : rest.password,
    database: resolvedUrl ? undefined : rest.database,
    autoLoadEntities: true,
    retryAttempts: 10,
    retryDelay: 3000,
  };
}

export function buildDataSourceOptions(config: ConfigLike): DataSourceOptions {
  return createDatabaseCoreOptions(config);
}

export const databaseConfig = (): TypeOrmModuleAsyncOptions => ({
  inject: [ConfigService],
  useFactory: async (config: ConfigService) => buildDatabaseOptionsAsync(config),
});
