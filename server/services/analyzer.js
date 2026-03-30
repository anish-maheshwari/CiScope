/**
 * Analyzes parsed CI steps.
 * Respects the _detectedTotalTime injected by the parser for Maven/Jenkins logs
 * where the true total time comes from the build footer, not step summation.
 */
function analyze(steps) {
  if (!steps || steps.length === 0) {
    return { totalTime: 0, slowestStep: null, flakySteps: [] };
  }

  // If the parser detected an authoritative total time, prefer it
  const parserTotal = steps._detectedTotalTime || 0;
  const summedTime = steps.reduce((s, st) => s + st.time, 0);
  const totalTime = parserTotal > 0 ? parserTotal : summedTime;

  const slowest = steps.reduce((max, s) => (s.time > max.time ? s : max), steps[0]);
  const slowestStep = slowest ? slowest.name : null;

  const flakySteps = steps
    .filter((s) => s.isFlaky || s.status === 'failed')
    .map((s) => s.name);

  return { totalTime, slowestStep, flakySteps };
}

module.exports = { analyze };
