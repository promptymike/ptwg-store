import { performance } from "node:perf_hooks";

const baseUrl = process.env.LOAD_BASE_URL ?? "http://127.0.0.1:3000";
const path = process.env.LOAD_PATH ?? "/";
const levels = (process.env.LOAD_LEVELS ?? "10,25,50,100,160,240")
  .split(",")
  .map((value) => Number.parseInt(value, 10))
  .filter((value) => Number.isFinite(value) && value > 0);
const durationMs = Number.parseInt(
  process.env.LOAD_DURATION_MS ?? "10000",
  10,
);

function percentile(values, ratio) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)];
}

async function runLevel(concurrency) {
  const deadline = performance.now() + durationMs;
  const latencies = [];
  let successes = 0;
  let failures = 0;

  async function worker() {
    while (performance.now() < deadline) {
      const startedAt = performance.now();
      try {
        const response = await fetch(new URL(path, baseUrl), {
          headers: { "user-agent": "templify-commercial-capacity/1.0" },
        });
        await response.arrayBuffer();
        latencies.push(performance.now() - startedAt);
        if (response.ok) successes += 1;
        else failures += 1;
      } catch {
        latencies.push(performance.now() - startedAt);
        failures += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const total = successes + failures;
  return {
    concurrency,
    requests: total,
    requestsPerSecond: Number((total / (durationMs / 1000)).toFixed(1)),
    errorRatePercent: Number(((failures / Math.max(1, total)) * 100).toFixed(2)),
    p50Ms: Math.round(percentile(latencies, 0.5)),
    p95Ms: Math.round(percentile(latencies, 0.95)),
    p99Ms: Math.round(percentile(latencies, 0.99)),
  };
}

console.log(`Capacity target: ${new URL(path, baseUrl)}`);
for (const level of levels) {
  const result = await runLevel(level);
  console.log(JSON.stringify(result));
  if (result.errorRatePercent >= 5 || result.p95Ms >= 10_000) {
    console.log("Breaking threshold reached; stopping the ramp.");
    break;
  }
}
