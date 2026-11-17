export interface ConfigLike {
  get<T = string>(key: string): T | undefined;
}

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
}

function isLocalUrl(value: string) {
  return /\/\/(localhost|127\.0\.0\.1)(:\d+)?(?:\/|$)/i.test(value);
}

function normalizeAbsoluteUrl(value: string | undefined, options?: { allowLocal?: boolean }) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (options?.allowLocal === false && isLocalUrl(candidate)) {
    return '';
  }

  try {
    const normalized = new URL(candidate);
    return trimTrailingSlash(normalized.toString());
  } catch {
    return '';
  }
}

/**
 * Splits a setting that may hold one URL or a comma-separated list of them.
 *
 * `FRONTEND_URL` was read straight into `new URL()`, so a comma-separated value threw and
 * the whole configuration failed to resolve. Two origins is the normal state during a
 * domain move -- `www.getwelluna.com` and `app.getwelluna.com` both have to work while DNS
 * and bookmarks catch up -- so the list form is accepted everywhere a URL is read.
 */
function normalizeUrlList(value: string | undefined, options?: { allowLocal?: boolean }) {
  return (value ?? '')
    .split(',')
    .map((entry) => normalizeAbsoluteUrl(entry, options))
    .filter(Boolean);
}

function resolveFrontendUrl() {
  const allowLocal = (process.env.NODE_ENV ?? 'development') !== 'production';
  const directCandidates = [
    process.env.FRONTEND_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.APP_URL,
  ];

  // The first entry is canonical: it is what goes into the links in emails, so it has to be
  // the one address the product wants people to end up at, not whichever also still works.
  for (const candidate of directCandidates) {
    const [first] = normalizeUrlList(candidate, { allowLocal });
    if (first) {
      return first;
    }
  }

  const vercelCandidates = [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ];

  for (const candidate of vercelCandidates) {
    const normalized = normalizeAbsoluteUrl(candidate, { allowLocal: false });
    if (normalized) {
      return normalized;
    }
  }

  throw new Error(
    allowLocal
      ? 'Frontend URL is not configured. Set FRONTEND_URL, NEXT_PUBLIC_APP_URL, or APP_URL in the environment.'
      : 'Frontend URL is not configured for production. Set FRONTEND_URL, NEXT_PUBLIC_APP_URL, APP_URL, or Vercel URL environment variables.',
  );
}

function resolveAllowedOrigins() {
  const allowLocal = (process.env.NODE_ENV ?? 'development') !== 'production';
  const canonical = resolveFrontendUrl();
  const extra = [
    ...normalizeUrlList(process.env.ALLOWED_ORIGINS, { allowLocal }),
    ...normalizeUrlList(process.env.FRONTEND_URL, { allowLocal }),
  ];

  return Array.from(new Set([canonical, ...extra]));
}

function parseBoolean(value: string | undefined, fallback = false) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  return value.toLowerCase() === 'true';
}

function readJwtKey(value?: string) {
  if (!value) {
    return '';
  }

  if (value.includes('-----BEGIN')) {
    return value;
  }

  try {
    return Buffer.from(value, 'base64').toString('utf8');
  } catch {
    return value;
  }
}

export const processEnvConfig: ConfigLike = {
  get<T = string>(key: string) {
    return process.env[key] as T | undefined;
  },
};

export function getEnvironment() {
  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    /**
     * Which deployment this is: `development` | `staging` | `production`.
     *
     * Deliberately separate from NODE_ENV, which is a Node/framework build concept and is
     * currently set to `development` on every deployed task. The AWS resource names are no
     * help either — the cluster called `staging` runs production. This is the one value that
     * says where the code is actually running, and it is what the health endpoint reports
     * and what gates anything environment-specific.
     */
    appEnvironment: (process.env.APP_ENVIRONMENT ?? 'development').trim().toLowerCase(),
    port: Number(process.env.PORT ?? 4000),
    frontendUrl: resolveFrontendUrl(),
    /**
     * Every browser origin the API will answer. The canonical frontend URL is always one of
     * them; `ALLOWED_ORIGINS` adds the rest.
     *
     * Separate from `frontendUrl` because the two answer different questions. "Where do we
     * send somebody in an email" has exactly one answer. "Whose scripts may call this API"
     * has as many as there are hostnames serving the app, which during a domain move is more
     * than one.
     */
    allowedOrigins: resolveAllowedOrigins(),
    databaseUrl: process.env.DATABASE_URL ?? process.env.DB_URL ?? '',
    databaseHost: process.env.DATABASE_HOST ?? process.env.DB_HOST ?? '',
    databasePort: Number(process.env.DATABASE_PORT ?? process.env.DB_PORT ?? 5432),
    databaseUsername: process.env.DATABASE_USERNAME ?? process.env.DB_USERNAME ?? '',
    databasePassword: process.env.DATABASE_PASSWORD ?? process.env.DB_PASSWORD ?? '',
    databaseName: process.env.DATABASE_NAME ?? process.env.DB_NAME ?? '',
    databaseSsl: parseBoolean(process.env.DATABASE_SSL ?? process.env.DB_SSL, true),
    databaseLogging: parseBoolean(process.env.DATABASE_LOGGING ?? process.env.DB_LOGGING, false),
    databaseConnectionTimeoutMs: Number(process.env.DATABASE_CONNECTION_TIMEOUT_MS ?? process.env.DB_CONNECTION_TIMEOUT_MS ?? 30000),
    databasePoolMax: Number(process.env.DATABASE_POOL_MAX ?? process.env.DB_POOL_MAX ?? 10),
    redisUrl: process.env.REDIS_URL ?? '',
    jwtPrivateKey: readJwtKey(process.env.JWT_PRIVATE_KEY),
    jwtPublicKey: readJwtKey(process.env.JWT_PUBLIC_KEY),
    jwtIssuer: process.env.JWT_ISSUER ?? 'kincare-api',
    jwtAudience: process.env.JWT_AUDIENCE ?? 'kincare-web',
    jwtAccessExpiry: process.env.JWT_ACCESS_EXPIRY ?? '15m',
    jwtRefreshExpiry: process.env.JWT_REFRESH_EXPIRY ?? '7d',
    jwtCookieDomain: process.env.JWT_COOKIE_DOMAIN ?? '',
    cookieSecure: parseBoolean(process.env.COOKIE_SECURE, process.env.NODE_ENV === 'production'),
    cookieSameSite: (process.env.COOKIE_SAMESITE ?? 'strict').toLowerCase(),
    // First-run bootstrap. Used only when no admin account exists yet; see
    // AdminBootstrapService. Never a standing credential — the created account is forced to
    // change its password before it can reach anything.
    bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL?.trim() ?? '',
    bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '',
    bootstrapAdminName: process.env.BOOTSTRAP_ADMIN_NAME?.trim() ?? '',
    // Admin sessions are shorter-lived than end-user sessions and carry their own audience.
    adminJwtAccessExpiry: process.env.ADMIN_JWT_ACCESS_EXPIRY ?? '15m',
    adminJwtRefreshExpiry: process.env.ADMIN_JWT_REFRESH_EXPIRY ?? '12h',
    // Admins must enrol in TOTP before they can use the console. Disable only for local dev.
    adminMfaRequired: parseBoolean(process.env.ADMIN_MFA_REQUIRED, true),
    appTermsVersion: process.env.APP_TERMS_VERSION ?? '2026-05-20',
    authReturnTokensInResponse: parseBoolean(process.env.AUTH_RETURN_TOKENS_IN_RESPONSE, false),
    authDebugTokens: parseBoolean(process.env.AUTH_DEBUG_TOKENS, false),
    bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS ?? 12),
    appEncryptionKey: process.env.APP_ENCRYPTION_KEY ?? '',
    appName: process.env.APP_NAME ?? 'Welluna',
    sendgridApiKey: process.env.SENDGRID_API_KEY ?? '',
    sendgridFromEmail: process.env.SENDGRID_FROM_EMAIL ?? '',
    // SendGrid Unsubscribe Group that owns the LunaTag access alert. When set, SendGrid renders the
    // opt-out link, hosts the preference page and suppresses later sends to anyone who opted out, so
    // this backend stores no preference of its own. Unset (0) means no unsubscribe link is offered.
    sendgridLunaTagUnsubscribeGroupId: Number(process.env.SENDGRID_LUNATAG_UNSUBSCRIBE_GROUP_ID ?? 0) || 0,
    mailHost: process.env.MAIL_HOST ?? '',
    mailPort: Number(process.env.MAIL_PORT ?? 587),
    mailUser: process.env.MAIL_USER ?? '',
    mailPassword: process.env.MAIL_PASSWORD ?? '',
    mailFrom: process.env.MAIL_FROM ?? '',
    mailSecure: parseBoolean(process.env.MAIL_SECURE, false),
    mailIgnoreTls: parseBoolean(process.env.MAIL_IGNORE_TLS, false),
    mailDisabled: parseBoolean(process.env.MAIL_DISABLED, false),
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY ?? '',
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
    cloudinaryFolder: process.env.CLOUDINARY_FOLDER ?? 'kincare/profiles',
    storageDriver: process.env.STORAGE_DRIVER ?? 's3',
    s3Endpoint: process.env.S3_ENDPOINT ?? '',
    s3Region: process.env.S3_REGION ?? 'us-east-1',
    s3Bucket: process.env.S3_BUCKET ?? '',
    s3AccessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
    s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
    s3ForcePathStyle: parseBoolean(process.env.S3_FORCE_PATH_STYLE, false),
    s3PublicBaseUrl: process.env.S3_PUBLIC_BASE_URL ?? '',
    s3ServerSideEncryption:
      process.env.S3_SERVER_SIDE_ENCRYPTION ?? (process.env.S3_ENDPOINT ? '' : 'AES256'),
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
    aiModel: process.env.AI_MODEL ?? 'claude-sonnet-4-20250514',
    aiMonthlyDefaultCap: Number(process.env.AI_MONTHLY_DEFAULT_CAP ?? 50),
    stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
    stripeSoloMonthlyPriceId: process.env.STRIPE_SOLO_MONTHLY_PRICE_ID ?? '',
    stripeSoloAnnualPriceId: process.env.STRIPE_SOLO_ANNUAL_PRICE_ID ?? '',
    stripeDuoMonthlyPriceId: process.env.STRIPE_DUO_MONTHLY_PRICE_ID ?? '',
    stripeDuoAnnualPriceId: process.env.STRIPE_DUO_ANNUAL_PRICE_ID ?? '',
    stripeFamilyMonthlyPriceId: process.env.STRIPE_FAMILY_MONTHLY_PRICE_ID ?? '',
    stripeFamilyAnnualPriceId: process.env.STRIPE_FAMILY_ANNUAL_PRICE_ID ?? '',
    stripeSuccessUrl: process.env.STRIPE_SUCCESS_URL ?? '',
    stripeCancelUrl: process.env.STRIPE_CANCEL_URL ?? '',
    stripePortalReturnUrl: process.env.STRIPE_PORTAL_RETURN_URL ?? '',
    turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY ?? '',
  };
}

export function assertDatabaseEnvironment(config: ConfigLike = processEnvConfig) {
  const databaseUrl = config.get<string>('DATABASE_URL') ?? config.get<string>('DB_URL') ?? '';
  const databaseHost = config.get<string>('DATABASE_HOST') ?? config.get<string>('DB_HOST') ?? '';
  const databaseUsername = config.get<string>('DATABASE_USERNAME') ?? config.get<string>('DB_USERNAME') ?? '';
  const databasePassword = config.get<string>('DATABASE_PASSWORD') ?? config.get<string>('DB_PASSWORD') ?? '';
  const databaseName = config.get<string>('DATABASE_NAME') ?? config.get<string>('DB_NAME') ?? '';

  const hasUrl = databaseUrl.length > 0;
  const hasParts = databaseHost.length > 0 && databaseUsername.length > 0 && databasePassword.length > 0 && databaseName.length > 0;

  if (!hasUrl && !hasParts) {
    throw new Error(
      'Database environment is not configured. Set DATABASE_URL or the DATABASE_HOST, DATABASE_PORT, DATABASE_USERNAME, DATABASE_PASSWORD, and DATABASE_NAME variables.',
    );
  }
}

export function assertAuthEnvironment(config: ConfigLike = processEnvConfig) {
  const privateKey = config.get<string>('JWT_PRIVATE_KEY') ?? '';
  const publicKey = config.get<string>('JWT_PUBLIC_KEY') ?? '';

  if (!privateKey || !publicKey) {
    throw new Error('Auth environment is not configured. Set JWT_PRIVATE_KEY and JWT_PUBLIC_KEY.');
  }
}
