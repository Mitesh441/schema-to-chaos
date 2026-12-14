export async function runConcurrentStressTest({
  targetUrl,
  method = "POST",
  payload = {},
  concurrency = 15,
}) {
  // Safety guard: restrict stress tests to localhost during development
  const parsedUrl = new URL(targetUrl);
  if (!["localhost", "127.0.0.1"].includes(parsedUrl.hostname)) {
    throw new Error("Safety block: Stress-runner only targets localhost URLs.");
  }

  const safeConcurrency = Math.min(Math.max(Number(concurrency) || 10, 1), 50);
  const startTime = performance.now();

  const requests = Array.from({ length: safeConcurrency }, async (_, index) => {
    const reqStart = performance.now();
    try {
      const response = await fetch(targetUrl, {
        method,
        headers: { "Content-Type": "application/json" },
        body:
          method !== "GET"
            ? JSON.stringify({ ...payload, requestIndex: index + 1 })
            : undefined,
      });

      const data = await response.json().catch(() => ({}));
      return {
        requestIndex: index + 1,
        status: response.status,
        ok: response.ok,
        durationMs: Math.round(performance.now() - reqStart),
        body: data,
      };
    } catch (err) {
      return {
        requestIndex: index + 1,
        status: 0,
        ok: false,
        durationMs: Math.round(performance.now() - reqStart),
        error: err.message,
      };
    }
  });

  const results = await Promise.allSettled(requests);
  const completed = results.map((r) => r.value);

  const succeededCount = completed.filter((r) => r.ok).length;
  const failedCount = completed.length - succeededCount;
  const avgLatencyMs = Math.round(
    completed.reduce((sum, r) => sum + r.durationMs, 0) / completed.length
  );

  return {
    targetUrl,
    totalRequests: safeConcurrency,
    succeededCount,
    failedCount,
    totalDurationMs: Math.round(performance.now() - startTime),
    avgLatencyMs,
    raceConditionDetected: succeededCount > 1,
    sampleResponses: completed.slice(0, 5),
  };
}