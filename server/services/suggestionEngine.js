/**
 * Rule-based suggestion engine — handles all log formats.
 * Each suggestion: { icon, text, impact, priority }
 */
function generateSuggestions(steps, totalTime, flakySteps, slowestStep) {
  const suggestions = [];

  // ── Guard: unparseable log ────────────────────────────────────────────────
  if (steps.length === 1 && steps[0].unparseable) {
    return [{
      icon: '⚠️',
      text: 'Upload a supported CI log format',
      impact: 'CIScope currently supports Jenkins/Maven, GitHub Actions, GitLab CI, and CIScope structured logs. Please upload one of these formats.',
      priority: 'high',
    }];
  }

  const format = steps._detectedFormat || 'unknown';

  // ── Jenkins / Maven / test-specific rules ─────────────────────────────────
  const cdpWarningStep = steps.find(s => s.meta?.cdpWarnings > 0);
  if (cdpWarningStep) {
    suggestions.push({
      icon: '🌐',
      text: 'Fix Chrome/ChromeDriver version mismatch',
      impact: `Found ${cdpWarningStep.meta.cdpWarnings} "Unable to find CDP implementation" warnings — your ChromeDriver version doesn't match the installed Chrome. Pin both to the same major version to eliminate Selenium environment instability.`,
      priority: 'high',
    });
  }

  const testStep = steps.find(s => /test suite|tests?|surefire|testng/i.test(s.name));
  if (testStep && testStep.isFlaky) {
    suggestions.push({
      icon: '🔄',
      text: 'Isolate flaky Selenium tests with retry logic',
      impact: `"${testStep.name}" is marked flaky. Add a TestNG retry listener (IRetryAnalyzer) or use @Test(retryAnalyzer=...) — avoid relying on network-sensitive assertions without explicit waits.`,
      priority: 'high',
    });
  }

  if (testStep && testStep.meta?.totalTests > 1 && testStep.time > 120) {
    const shardSavings = Math.round(testStep.time * 0.6);
    suggestions.push({
      icon: '⚡',
      text: 'Parallelize test execution with TestNG parallel suites',
      impact: `Running ${testStep.meta.totalTests} tests sequentially takes ${testStep.time}s. Configuring parallel="tests" in testng.xml could reduce this by ~60%, saving ~${shardSavings}s per build.`,
      priority: 'medium',
    });
  }

  if (format === 'maven' && totalTime > 300) {
    suggestions.push({
      icon: '📦',
      text: 'Enable Maven dependency caching in Jenkins',
      impact: `Configure Jenkins workspace to cache the ~/.m2/repository directory between builds. First-time Maven builds download all dependencies fresh — caching can save 30–120s depending on pom.xml size.`,
      priority: 'medium',
    });
  }

  if (format === 'maven' && /chromium|chrome|selenium/i.test(steps.map(s => s.name + JSON.stringify(s.meta || {})).join())) {
    suggestions.push({
      icon: '🖥️',
      text: 'Use a dedicated Selenium Grid instead of local ChromeDriver',
      impact: 'Spinning up a Chrome instance per test serializes execution and causes resource contention. A Selenium Grid lets tests run in parallel across multiple browser nodes.',
      priority: 'medium',
    });
  }

  // ── Standard rules (applicable to all formats) ────────────────────────────

  // Dependency caching (non-Maven)
  if (format !== 'maven') {
    const depStep = steps.find(s => /instal|depend|npm|yarn|pip|gem|bundle/i.test(s.name));
    if (depStep && depStep.time > 30) {
      const savings = Math.round(depStep.time * 0.95);
      suggestions.push({
        icon: '📦',
        text: 'Enable dependency caching',
        impact: `Reduces "${depStep.name}" from ${depStep.time}s → ~${depStep.time - savings}s, saving ~${savings}s per build`,
        priority: 'high',
      });
    }
  }

  // Flaky steps (generic)
  if (flakySteps.length > 0 && !cdpWarningStep) {
    suggestions.push({
      icon: '🔄',
      text: 'Isolate and stabilize flaky steps',
      impact: `Eliminates wasted retry time in: ${flakySteps.join(', ')}`,
      priority: 'high',
    });
  }

  // Parallelization (non-Maven generic)
  if (totalTime > 300 && steps.length > 2 && format !== 'maven') {
    const saved = Math.round(totalTime * 0.35);
    suggestions.push({
      icon: '⚡',
      text: 'Parallelize independent pipeline steps',
      impact: `Could reduce total build time by ~35%, saving roughly ${saved}s per run`,
      priority: 'medium',
    });
  }

  // Slowest step (generic)
  if (slowestStep && format !== 'maven') {
    const step = steps.find(s => s.name === slowestStep);
    const depStep = steps.find(s => /instal|depend|npm|yarn/i.test(s.name));
    const alreadyCovered = depStep?.name === slowestStep;
    if (step && step.time > 120 && !alreadyCovered) {
      const pct = totalTime > 0 ? Math.round((step.time / totalTime) * 100) : 0;
      suggestions.push({
        icon: '🎯',
        text: `Break down the "${slowestStep}" step`,
        impact: `This step consumes ${pct}% of total build time (${step.time}s) — profiling and splitting it would have the highest individual impact`,
        priority: 'medium',
      });
    }
  }

  return suggestions.slice(0, 5);
}

/**
 * Generates a 1–2 sentence key insight from analysis results.
 */
function generateKeyInsight(steps, totalTime, flakySteps, slowestStep) {
  if (!steps || steps.length === 0) {
    return 'No CI log data found. Upload a valid CI log to see insights.';
  }

  if (steps.length === 1 && steps[0].unparseable) {
    return 'This log format could not be fully parsed. CIScope supports Jenkins/Maven, GitHub Actions, GitLab CI, and CIScope structured logs. Try uploading a log from one of these systems.';
  }

  const format = steps._detectedFormat || 'unknown';
  const parts = [];

  // Jenkins/Maven specific
  const cdpStep = steps.find(s => s.meta?.cdpWarnings > 0);
  if (cdpStep) {
    parts.push(`Chrome/ChromeDriver version mismatch detected (${cdpStep.meta.cdpWarnings} CDP warnings) — this causes Selenium environment instability and will eventually break tests.`);
  }

  const testStep = steps.find(s => s.isFlaky && /test/i.test(s.name));
  if (testStep) {
    parts.push(`"${testStep.name}" is flaky, suggesting network-dependent or timing-sensitive assertions that need explicit waits or retry logic.`);
  }

  // Standard insights
  if (parts.length === 0 && slowestStep && totalTime > 0) {
    const step = steps.find(s => s.name === slowestStep);
    if (step) {
      const pct = Math.round((step.time / totalTime) * 100);
      if (pct >= 25) {
        parts.push(`"${slowestStep}" is consuming ${pct}% of build time — your primary bottleneck.`);
      }
    }
  }

  if (flakySteps.length > 0 && parts.length < 2) {
    const noun = flakySteps.length === 1 ? 'step is' : 'steps are';
    parts.push(`${flakySteps.length} ${noun} flaky: ${flakySteps.join(', ')}.`);
  }

  if (parts.length === 0) {
    if (totalTime > 600) {
      parts.push('Build time exceeds 10 minutes — parallelizing independent steps would have the highest impact.');
    } else if (totalTime > 0) {
      parts.push('Pipeline looks healthy! No critical bottlenecks or flaky steps detected.');
    } else {
      parts.push('Log parsed successfully. Review the step breakdown for optimization opportunities.');
    }
  }

  return parts.slice(0, 2).join(' ');
}

module.exports = { generateSuggestions, generateKeyInsight };
