const { createHash, createHmac } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function loadEnv() {
  const envPath = join(__dirname, '..', '.env');
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^"|"$/g, '');
    if (!(key in process.env)) process.env[key] = value;
  }
}

function hashHex(value) {
  return createHash('sha256').update(value).digest('hex');
}

function hmac(key, value) {
  return createHmac('sha256', key).update(value).digest();
}

function hmacHex(key, value) {
  return createHmac('sha256', key).update(value).digest('hex');
}

function amzDate(date = new Date()) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function dateStamp(date = new Date()) {
  return amzDate(date).slice(0, 8);
}

function encodePart(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function buildBaseUrl(key, env) {
  const encodedKey = key.split('/').map(encodePart).join('/');
  if (env.endpoint) {
    const endpoint = new URL(env.endpoint);
    if (env.forcePathStyle) {
      endpoint.pathname = `${endpoint.pathname.replace(/\/+$/, '')}/${env.bucket}/${encodedKey}`;
    } else {
      endpoint.hostname = `${env.bucket}.${endpoint.hostname}`;
      endpoint.pathname = `${endpoint.pathname.replace(/\/+$/, '')}/${encodedKey}`;
    }
    return endpoint;
  }

  return new URL(`https://${env.bucket}.s3.${env.region}.amazonaws.com/${encodedKey}`);
}

function signingKey(secret, stamp, region) {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, stamp), region), 's3'), 'aws4_request');
}

function sign(method, key, body, env, extraHeaders = {}) {
  const now = new Date();
  const stamp = dateStamp(now);
  const timestamp = amzDate(now);
  const url = buildBaseUrl(key, env);
  const payloadHash = hashHex(body || '');
  const headers = {
    host: url.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': timestamp,
    ...extraHeaders,
  };
  const signedHeaderKeys = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderKeys.map((header) => `${header}:${headers[header]}\n`).join('');
  const signedHeaders = signedHeaderKeys.join(';');
  const canonicalRequest = [method, url.pathname, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${stamp}/${env.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', timestamp, scope, hashHex(canonicalRequest)].join('\n');
  const signature = hmacHex(signingKey(env.secretAccessKey, stamp, env.region), stringToSign);

  return {
    url,
    headers: {
      ...extraHeaders,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': timestamp,
      Authorization: `AWS4-HMAC-SHA256 Credential=${env.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

async function request(method, key, env, body = '') {
  const signed = sign(method, key, body, env, {
    ...(method === 'PUT' ? { 'content-type': 'text/plain' } : {}),
  });
  const response = await fetch(signed.url, {
    method,
    headers: signed.headers,
    body: method === 'PUT' ? body : undefined,
  });
  const text = await response.text().catch(() => '');
  if (!response.ok) {
    throw new Error(`${method} failed (${response.status}): ${text}`);
  }
  return text;
}

async function main() {
  loadEnv();
  const env = {
    endpoint: process.env.S3_ENDPOINT || '',
    region: process.env.S3_REGION || 'us-east-1',
    bucket: process.env.S3_BUCKET || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    forcePathStyle: (process.env.S3_FORCE_PATH_STYLE || '').toLowerCase() === 'true',
  };

  for (const [name, value] of Object.entries(env)) {
    if (name === 'endpoint' || name === 'forcePathStyle') continue;
    if (!value || String(value).startsWith('REPLACE_')) {
      throw new Error(`Missing ${name}. Update backend/.env S3 settings first.`);
    }
  }

  const key = `health-check/s3-check-${Date.now()}.txt`;
  const body = `wellunacare s3 check ${new Date().toISOString()}`;
  await request('PUT', key, env, body);
  const downloaded = await request('GET', key, env);
  if (downloaded !== body) throw new Error('Downloaded object did not match uploaded content.');
  await request('DELETE', key, env);
  console.log(`S3 storage check passed for bucket ${env.bucket}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
