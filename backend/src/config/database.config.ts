import { promises as dns } from 'node:dns';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleAsyncOptions, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';
import { assertDatabaseEnvironment, ConfigLike, getEnvironment } from './environment';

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
};

function useSourceRuntimeGlobs() {
  return __filename.endsWith('.ts');
}

function resolveGlobPattern(sourcePattern: string, distPattern: string) {
  return useSourceRuntimeGlobs() ? sourcePattern : distPattern;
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

async function resolveDatabaseUrl(config: ConfigLike) {
  const env = getEnvironment();
  const primaryUrl = normalizeDatabaseUrl(config.get<string>('DATABASE_URL') ?? env.databaseUrl);
  const fallbackUrl = normalizeDatabaseUrl(config.get<string>('DATABASE_URL_FALLBACK') ?? '');

  if (!primaryUrl) {
    return primaryUrl;
  }

  if (!fallbackUrl) {
    return primaryUrl;
  }

  try {
    const primaryHost = new URL(primaryUrl).hostname;
    await dns.lookup(primaryHost);
    return primaryUrl;
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: string }).code) : '';

    if (code === 'ENOTFOUND') {
      return fallbackUrl;
    }

    throw error;
  }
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
    migrationsRun: true,
    migrations: [resolveGlobPattern('src/database/migrations/*.ts', 'dist/database/migrations/*.js')],
    entities: [resolveGlobPattern('src/**/*.entity.ts', 'dist/**/*.entity.js')],
    subscribers: [resolveGlobPattern('src/**/*.subscriber.ts', 'dist/**/*.subscriber.js')],
    ssl: sslEnabled ? { rejectUnauthorized: false } : false,
  };
}

export function buildDatabaseOptions(config: ConfigService): TypeOrmModuleOptions {
  const { entities: _entities, ...rest } = createDatabaseCoreOptions(config);

  return {
    ...rest,
    autoLoadEntities: true,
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
  };
}

export function buildDataSourceOptions(config: ConfigLike): DataSourceOptions {
  return createDatabaseCoreOptions(config);
}

export const databaseConfig = (): TypeOrmModuleAsyncOptions => ({
  inject: [ConfigService],
  useFactory: async (config: ConfigService) => buildDatabaseOptionsAsync(config),
});
