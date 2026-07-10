const { performance } = require('perf_hooks');

const targetUrl = process.argv[2] || process.env.DASHBOARD_LOAD_TEST_URL || 'http://127.0.0.1:3000/dashboard';
const totalRequests = Number(process.env.DASHBOARD_LOAD_TEST_REQUESTS || 40);
const concurrency = Number(process.env.DASHBOARD_LOAD_TEST_CONCURRENCY || 5);
const p95ThresholdMs = Number(process.env.DASHBOARD_LOAD_TEST_P95_MS || 1500);
const authCookie = process.env.DASHBOARD_LOAD_TEST_COOKIE;

function percentile(values, percentileRank) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((percentileRank / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
}

async function requestOnce(index) {
  const started = performance.now();
  const response = await fetch(targetUrl, {
    redirect: 'manual',
    headers: authCookie ? { cookie: authCookie } : undefined,
  });
  const elapsed = performance.now() - started;

  return {
    index,
    status: response.status,
    ok: response.status >= 200 && response.status < 400,
    elapsed_ms: Number(elapsed.toFixed(2)),
  };
}

async function runPool() {
  const results = [];
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < totalRequests) {
      const index = nextIndex;
      nextIndex += 1;
      try {
        results.push(await requestOnce(index));
      } catch (error) {
        results.push({
          index,
          status: 0,
          ok: false,
          elapsed_ms: 0,
          error: error.message,
        });
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results.sort((a, b) => a.index - b.index);
}

async function main() {
  const started = performance.now();
  const results = await runPool();
  const elapsedValues = results.filter((item) => item.elapsed_ms > 0).map((item) => item.elapsed_ms);
  const failures = results.filter((item) => !item.ok);
  const statusCounts = results.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});
  const summary = {
    ok: failures.length === 0 && percentile(elapsedValues, 95) <= p95ThresholdMs,
    target_url: targetUrl,
    requests: totalRequests,
    concurrency,
    total_elapsed_ms: Number((performance.now() - started).toFixed(2)),
    p50_ms: percentile(elapsedValues, 50),
    p95_ms: percentile(elapsedValues, 95),
    p99_ms: percentile(elapsedValues, 99),
    p95_threshold_ms: p95ThresholdMs,
    status_counts: statusCounts,
    failures: failures.slice(0, 5),
  };

  console.log(JSON.stringify(summary, null, 2));
  if (!summary.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, message: error.message }, null, 2));
  process.exitCode = 1;
});
