/**
 * Scores a CI pipeline 0–100.
 *
 * Handles:
 *  - unparseable logs → score = 0 with explanation flag
 *  - Maven/Jenkins logs with test failures, CDP warnings (env instability)
 *  - Standard step-level scoring
 */
function score(steps, totalTime, flakySteps) {
  // Unrecognized format — do NOT default to 100
  if (steps.length === 1 && steps[0].unparseable) return 0;

  // Hard build failure from parser-detected status
  if (steps._parsedBuildStatus === 'failed') {
    return Math.max(0, 30 - flakySteps.length * 5);
  }

  let s = 100;

  // ── Time-based penalties ──────────────────────────────────
  if (totalTime > 300)  s -= 10;  // > 5 min
  if (totalTime > 600)  s -= 15;  // > 10 min
  if (totalTime > 900)  s -= 10;  // > 15 min
  if (totalTime > 1800) s -= 10;  // > 30 min

  // ── Slow individual steps (> 2 min) ──────────────────────
  const slowSteps = steps.filter((st) => st.time > 120);
  s -= slowSteps.length * 8;

  // ── Flaky / failed steps ──────────────────────────────────
  s -= flakySteps.length * 12;

  const hardFailed = steps.filter((st) => st.status === 'failed' && !st.isFlaky);
  s -= hardFailed.length * 20;

  // ── Environment instability (CDP version mismatch etc.) ──
  for (const st of steps) {
    if (st.meta?.cdpWarnings > 0) {
      // Repeated CDP mismatch = environment drift
      s -= Math.min(15, st.meta.cdpWarnings * 3);
    }
    if (st.meta?.warnings > 10) {
      s -= Math.min(10, Math.floor(st.meta.warnings / 5));
    }
  }

  // ── Test failure rate ─────────────────────────────────────
  for (const st of steps) {
    if (st.meta?.failures > 0 && st.meta?.totalTests > 0) {
      const failRate = st.meta.failures / st.meta.totalTests;
      s -= Math.round(failRate * 30);
    }
  }

  return Math.max(0, Math.min(100, Math.round(s)));
}

module.exports = { score };
