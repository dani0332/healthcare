/**
 * Does Stripe charge what the pricing page says?
 *
 * The plan table in `subscription-plans.ts` is what every price on the site is drawn from.
 * The amount actually taken is whatever the Stripe price behind `STRIPE_*_PRICE_ID` says.
 * Nothing kept those two in step, and on 11 November 2026 they were not: the page offered
 * Duo at $16.99 a month and Family at $29.99 while Stripe was set to charge $14.99 and
 * $24.99. Annual was right; only monthly had drifted.
 *
 * Run it by hand or in CI wherever the Stripe keys are available:
 *
 *     npm run stripe:check-prices
 *
 * Exits non-zero on any difference, and says which way round it is.
 */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function loadEnv() {
  const envPath = join(__dirname, '..', '.env');
  try {
    for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim().replace(/^"|"$/g, '');
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // Deployed environments pass the variables in directly; there is no .env to read.
  }
}

/**
 * The plan table, read from the build.
 *
 * Reading the compiled module rather than re-typing the numbers is the whole point: a copy
 * here would be one more thing to drift.
 */
function loadPlans() {
  for (const candidate of [
    '../dist/src/modules/subscriptions/subscription-plans.js',
    '../dist/modules/subscriptions/subscription-plans.js',
  ]) {
    try {
      return require(candidate).SUBSCRIPTION_PLANS;
    } catch {
      // Try the next layout.
    }
  }
  throw new Error('Could not find the compiled plan table. Run `npm run build` first.');
}

async function stripeGet(path, secret) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(`Stripe ${path}: ${body.error ? body.error.message : response.status}`);
  }
  return body;
}

async function main() {
  loadEnv();

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    console.log('STRIPE_SECRET_KEY is not set; nothing to compare. Skipping.');
    return 0;
  }

  const plans = loadPlans();
  const checks = [];

  for (const plan of plans) {
    const key = plan.key.toUpperCase();
    checks.push(
      { label: `${plan.name} monthly`, env: `STRIPE_${key}_MONTHLY_PRICE_ID`, expected: plan.monthlyPrice, interval: 'month' },
      { label: `${plan.name} annual`, env: `STRIPE_${key}_ANNUAL_PRICE_ID`, expected: plan.annualTotal, interval: 'year' },
    );
  }

  let failures = 0;
  let compared = 0;

  for (const check of checks) {
    const priceId = process.env[check.env];
    if (!priceId) continue;

    const price = await stripeGet(`prices/${priceId}`, secret);
    const charged = (price.unit_amount ?? 0) / 100;
    const interval = price.recurring ? price.recurring.interval : null;
    compared += 1;

    const amountMatches = Math.abs(charged - Number(check.expected)) < 0.005;
    const intervalMatches = interval === check.interval;

    if (amountMatches && intervalMatches) {
      console.log(`  ok    ${check.label.padEnd(16)} $${charged.toFixed(2)} / ${interval}`);
      continue;
    }

    failures += 1;
    if (!amountMatches) {
      console.error(
        `  DRIFT ${check.label.padEnd(16)} the site says $${Number(check.expected).toFixed(2)}, ` +
          `Stripe charges $${charged.toFixed(2)} (${priceId})`,
      );
    }
    if (!intervalMatches) {
      console.error(`  DRIFT ${check.label.padEnd(16)} expected a ${check.interval}ly price, Stripe says ${interval}`);
    }
  }

  if (compared === 0) {
    console.log('No STRIPE_*_PRICE_ID values are set; nothing to compare.');
    return 0;
  }

  if (failures > 0) {
    console.error(`\n${failures} price(s) differ between the site and Stripe.`);
    console.error('Fix whichever is wrong: the table in subscription-plans.ts, or the price in Stripe.');
    return 1;
  }

  console.log(`\nAll ${compared} prices match.`);
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
