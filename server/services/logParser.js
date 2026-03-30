/**
 * CIScope Multi-Format Log Parser
 *
 * Detects and parses 5 real-world CI log formats:
 *  1. CIScope custom  [END] Step | duration: Xs | status: success
 *  2. Maven/Surefire  [INFO] Tests run: N, Failures: F, Time elapsed: T s -- in Suite
 *                     [INFO] Total time: MM:SS min / [INFO] BUILD SUCCESS|FAILURE
 *  3. Jenkins Pipeline stage-level timestamps (Mar 27, 2026 4:57:35 PM ... 4:58:13 PM)
 *  4. GitHub Actions  ##[group]Step Name ... ##[endgroup] + "Elapsed: NNs"
 *  5. Generic         "FAILED" / "ERROR" / "Timeout" keyword detection
 *
 * Never returns an empty array — always produces at least one meaningful step.
 * Never defaults to score 100 on a real log: if parsing uncertainty exists,
 * an 'unparseable' flag is set so the scorer can degrade gracefully.
 */

// ─── Format 1: CIScope custom structured format ─────────────────────────────
function parseCIScopeFormat(lines) {
  const steps = [];
  const stepIndex = {};
  const retryNames = new Set();

  for (const line of lines) {
    const t = line.trim();

    const retryMatch = t.match(/(?:retrying\s+step[:\s]+|##\[retry\]\s*)(.+)/i);
    if (retryMatch) retryNames.add(retryMatch[1].trim());

    const endMatch = t.match(
      /\[END\]\s+(.+?)\s*\|\s*duration:\s*(\d+)s\s*\|\s*status:\s*(success|failed|warning)/i
    );
    if (!endMatch) continue;

    const [, rawName, timeStr, rawStatus] = endMatch;
    const name = rawName.trim();
    const time = parseInt(timeStr, 10);
    const status = rawStatus.toLowerCase();

    if (stepIndex[name] !== undefined) {
      const existing = steps[stepIndex[name]];
      existing.retries = (existing.retries || 0) + 1;
      existing.time += time;
      if (status === 'success') existing.status = 'success';
      existing.isFlaky = true;
    } else {
      stepIndex[name] = steps.length;
      steps.push({ name, time, status, retries: 0, isFlaky: false });
    }
  }

  for (const name of retryNames) {
    if (stepIndex[name] !== undefined) steps[stepIndex[name]].isFlaky = true;
  }

  return steps;
}

// ─── Format 2: Maven/Surefire + Jenkins ─────────────────────────────────────
function parseMavenJenkinsFormat(content, lines) {
  const steps = [];

  // ── 2a. Maven phase detection from [INFO] --- plugin:version:goal (phase)
  const phaseMap = {
    'clean:.*:clean': 'Clean',
    'resources:.*:resources': 'Process Resources',
    'compiler:.*:compile': 'Compile Sources',
    'resources:.*:testResources': 'Process Test Resources',
    'compiler:.*:testCompile': 'Compile Tests',
    'surefire:.*:test': 'Run Tests',
    'jar:.*:jar': 'Package JAR',
    'install:.*:install': 'Install Artifact',
    'deploy:.*:deploy': 'Deploy Artifact',
  };

  const phaseTimestamps = {}; // phase label -> start timestamp (ms)

  // Extract timestamps from log lines (Jenkins timestamps like "Mar 27, 2026 4:57:35 PM")
  const tsRegex = /([A-Z][a-z]{2}\s+\d+,\s+\d{4}\s+\d+:\d+:\d+\s+[AP]M)/;
  let lastTimestamp = null;
  let currentPhaseLabel = null;
  let phaseResults = [];

  for (const line of lines) {
    const t = line.trim();

    // Parse timestamp
    const tsMatch = t.match(tsRegex);
    if (tsMatch) {
      const ts = new Date(tsMatch[1]).getTime();
      if (!isNaN(ts)) lastTimestamp = ts;
    }

    // Detect Maven phase start
    for (const [pattern, label] of Object.entries(phaseMap)) {
      if (new RegExp(`--- ${pattern}`, 'i').test(t)) {
        if (currentPhaseLabel && lastTimestamp && phaseTimestamps[currentPhaseLabel]) {
          const elapsed = Math.round((lastTimestamp - phaseTimestamps[currentPhaseLabel]) / 1000);
          phaseResults.push({ phaseName: currentPhaseLabel, elapsed });
        }
        currentPhaseLabel = label;
        phaseTimestamps[label] = lastTimestamp || Date.now();
        break;
      }
    }
  }

  // ── 2b. Surefire test summary  [INFO] Tests run: N, Failures: F, Errors: E, Skipped: S, Time elapsed: T s
  const surefireRe = /\[INFO\]\s+Tests run:\s*(\d+),\s*Failures:\s*(\d+),\s*Errors:\s*(\d+),\s*Skipped:\s*(\d+),\s*Time elapsed:\s*([\d.]+)\s*s/gi;
  let sm;
  const surefireSuites = [];
  while ((sm = surefireRe.exec(content)) !== null) {
    surefireSuites.push({
      total: parseInt(sm[1]),
      failures: parseInt(sm[2]),
      errors: parseInt(sm[3]),
      skipped: parseInt(sm[4]),
      elapsed: Math.round(parseFloat(sm[5])),
    });
  }

  // Top-level summary (last [INFO] Tests run: ... without "-- in")
  const topSuiteRe = /\[INFO\]\s+Tests run:\s*(\d+),\s*Failures:\s*(\d+),\s*Errors:\s*(\d+),\s*Skipped:\s*(\d+)\s*$/m;
  const topMatch = content.match(topSuiteRe);

  // ── 2c. Total build time from Maven footer
  const totalTimeRe = /\[INFO\]\s+Total time:\s*(?:(\d+):(\d+)\s*min|(\d+(?:\.\d+)?)\s*s)/i;
  const ttMatch = content.match(totalTimeRe);
  let totalBuildTime = 0;
  if (ttMatch) {
    if (ttMatch[1]) totalBuildTime = parseInt(ttMatch[1]) * 60 + parseInt(ttMatch[2]);
    else if (ttMatch[3]) totalBuildTime = Math.round(parseFloat(ttMatch[3]));
  }

  // ── 2d. Build status
  const buildSuccess = /\[INFO\]\s+BUILD SUCCESS/i.test(content);
  const buildFailure = /\[INFO\]\s+BUILD FAILURE/i.test(content);

  // ── 2e. Git/Checkout phase
  const gitCloneTime = (() => {
    const gitLines = lines.filter(l => /cloning|git fetch|git checkout/i.test(l));
    if (gitLines.length === 0) return null;
    // Try to estimate from timestamps
    let firstTs = null, lastTs = null;
    for (const gl of gitLines) {
      const tsm = gl.match(tsRegex);
      if (tsm) {
        const t = new Date(tsm[1]).getTime();
        if (!isNaN(t)) {
          if (!firstTs) firstTs = t;
          lastTs = t;
        }
      }
    }
    if (firstTs && lastTs && lastTs > firstTs) return Math.round((lastTs - firstTs) / 1000);
    return gitLines.length > 0 ? 5 : null; // default 5s for checkout
  })();

  // ── 2f. Extract individual test cases from FORM RESULT blocks
  const formBlocks = [];
  const formRe = /={5,}\s*([\w\s]+?FORM\s+RESULT[\w\s]*?)\s*={5,}\n([\s\S]+?)(?:={5,}|$)/gi;
  let fm;
  while ((fm = formRe.exec(content)) !== null) {
    const blockTitle = fm[1].trim();
    const blockContent = fm[2];

    const statusMatch = blockContent.match(/STATUS\s*:\s*(✅\s*PASS|❌\s*FAIL|PASS|FAIL)/i);
    const status = statusMatch
      ? statusMatch[1].includes('PASS') || statusMatch[1].includes('✅') ? 'success' : 'failed'
      : 'success';
    formBlocks.push({ title: blockTitle, status });
  }

  // ── 2g. Timestamp-based individual test timing (from ➡️ markers)
  // Extract browser init timestamps to approximate per-test time
  const testTimestamps = [];
  for (const line of lines) {
    const tm = line.match(tsRegex);
    if (tm && /org\.openqa\.selenium.*DriverService|🔹\s*Jenkins/i.test(line)) {
      const ts = new Date(tm[1]).getTime();
      if (!isNaN(ts)) testTimestamps.push(ts);
    }
  }

  // ── Build the steps array ────────────────────────────────────────────────

  // Step 1: Checkout / workspace setup
  if (gitCloneTime !== null || /cloning|git init|workspace/i.test(content)) {
    steps.push({
      name: 'Checkout & Workspace Setup',
      time: gitCloneTime || 8,
      status: 'success',
      retries: 0,
      isFlaky: false,
    });
  }

  // Step 2: Maven Compile (estimate from total if no phase timing)
  const compileTime = estimatePhaseTime('Compile Sources', phaseResults, totalBuildTime, 0.03);
  if (/compiler.*compile/i.test(content)) {
    steps.push({
      name: 'Compile Sources',
      time: compileTime,
      status: 'success',
      retries: 0,
      isFlaky: false,
    });
  }

  // Step 3: Test Suite Execution
  if (surefireSuites.length > 0 || topMatch) {
    // Use the longest surefire suite for primary timing
    const primary = surefireSuites.sort((a, b) => b.elapsed - a.elapsed)[0];
    const totalTests = topMatch ? parseInt(topMatch[1]) : (primary ? primary.total : 0);
    const failures = topMatch ? parseInt(topMatch[2]) : (primary ? primary.failures + primary.errors : 0);
    const testElapsed = primary ? primary.elapsed : (totalBuildTime ? Math.round(totalBuildTime * 0.85) : 60);

    const cdpWarnings = (content.match(/Unable to find CDP implementation/gi) || []).length;
    const isFlaky = cdpWarnings > 2; // repeated CDP mismatch = environment instability
    const hasFailed = failures > 0;

    steps.push({
      name: `Run Test Suite (${totalTests} tests)`,
      time: testElapsed,
      status: hasFailed ? 'failed' : 'success',
      retries: 0,
      isFlaky,
      meta: { totalTests, failures, cdpWarnings },
    });
  }

  // Step 4: Package / JAR (if present)
  if (/jar:.*:jar|packaging/i.test(content)) {
    const packTime = estimatePhaseTime('Package JAR', phaseResults, totalBuildTime, 0.02);
    steps.push({ name: 'Package Artifact', time: packTime, status: 'success', retries: 0, isFlaky: false });
  }

  // Step 5: Deployment / post-build (Jenkins archiving, email)
  if (/archiving|sending email|deploy/i.test(content)) {
    steps.push({ name: 'Post-Build Actions', time: totalBuildTime ? Math.round(totalBuildTime * 0.02) : 5, status: 'success', retries: 0, isFlaky: false });
  }

  // Ensure total time is consistent: if we have a known total, proportionally scale steps
  if (totalBuildTime > 0 && steps.length > 0) {
    const parsedTotal = steps.reduce((s, st) => s + st.time, 0);
    if (parsedTotal < totalBuildTime * 0.5) {
      // Assign remaining time to the largest step
      const largestIdx = steps.reduce((bi, s, i, arr) => s.time > arr[bi].time ? i : bi, 0);
      steps[largestIdx].time += (totalBuildTime - parsedTotal);
    }
  }

  return { steps, totalBuildTime, buildSuccess, buildFailure };
}

function estimatePhaseTime(label, phaseResults, totalBuildTime, fraction) {
  const found = phaseResults.find(p => p.phaseName === label);
  if (found) return found.elapsed;
  return totalBuildTime ? Math.max(1, Math.round(totalBuildTime * fraction)) : 5;
}

// ─── Format 3: GitHub Actions ────────────────────────────────────────────────
function parseGitHubActionsFormat(lines) {
  const steps = [];
  const stepIndex = {};

  for (const line of lines) {
    const t = line.trim();

    // ##[group]Step Name
    const groupMatch = t.match(/^##\[group\](.+)/);
    if (groupMatch) {
      const name = groupMatch[1].trim();
      if (!stepIndex[name]) {
        stepIndex[name] = { name, startFound: true };
      }
      continue;
    }

    // Elapsed: Ns or Elapsed: Nm Ns
    const elapsedMatch = t.match(/Elapsed:\s*(?:(\d+)m\s*)?(\d+)s/i);
    if (elapsedMatch) {
      const mins = parseInt(elapsedMatch[1] || '0', 10);
      const secs = parseInt(elapsedMatch[2], 10);
      const time = mins * 60 + secs;
      // Assign to last known group header
      const names = Object.keys(stepIndex);
      if (names.length > 0) {
        const last = names[names.length - 1];
        stepIndex[last].time = time;
      }
      continue;
    }

    // Error/fail indicators
    const failMatch = t.match(/^##\[error\](.+)/);
    if (failMatch) {
      const names = Object.keys(stepIndex);
      if (names.length > 0) stepIndex[names[names.length - 1]].failed = true;
    }
  }

  for (const [name, info] of Object.entries(stepIndex)) {
    if (info.time !== undefined) {
      steps.push({
        name,
        time: info.time,
        status: info.failed ? 'failed' : 'success',
        retries: 0,
        isFlaky: false,
      });
    }
  }

  return steps;
}

// ─── Format 4: Generic keyword-based heuristic ───────────────────────────────
function parseGenericFormat(content, lines) {
  const steps = [];

  // Try to find any timestamp-delimited sections
  const tsRe = /(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2})/g;
  const timestamps = [];
  let tm;
  while ((tm = tsRe.exec(content)) !== null) {
    timestamps.push({ ts: new Date(tm[1]).getTime(), pos: tm.index });
  }

  // Look for FAILED / ERROR lines
  const failLines = lines.filter(l => /\b(FAIL(ED|URE)?|ERROR|Exception|timeout)\b/i.test(l));

  // Look for test result summaries
  const testSummary = content.match(/(\d+)\s+(?:tests?|specs?)\s+(?:passed|failed)/gi);

  // Build time from any "total time:", "duration:", "elapsed:"
  const timeRe = /(?:total\s+time|duration|elapsed)[:\s]+(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+(?:\.\d+)?)\s*s)/gi;
  let totalSecs = 0;
  let tme;
  while ((tme = timeRe.exec(content)) !== null) {
    const h = parseInt(tme[1] || '0');
    const m = parseInt(tme[2] || '0');
    const s = parseFloat(tme[3] || '0');
    const candidate = h * 3600 + m * 60 + s;
    if (candidate > totalSecs) totalSecs = candidate;
  }

  // Maven Total time: MM:SS min
  const mavenTotal = content.match(/Total time:\s+(\d+):(\d+)\s*min/i);
  if (mavenTotal) totalSecs = parseInt(mavenTotal[1]) * 60 + parseInt(mavenTotal[2]);

  const hasFailed = failLines.length > 0 ||
    /BUILD FAILURE|Tests.*FAILED/i.test(content);

  // Count WARNINGs as environment instability signals
  const warnCount = (content.match(/\bWARNING\b/gi) || []).length;

  if (totalSecs > 0 || hasFailed || (content.length > 500)) {
    steps.push({
      name: 'CI Pipeline',
      time: Math.round(totalSecs) || 60,
      status: hasFailed ? 'failed' : 'success',
      retries: 0,
      isFlaky: warnCount > 5,
      meta: { warnings: warnCount, failLines: failLines.length },
    });
  }

  return steps;
}

// ─── Detector ────────────────────────────────────────────────────────────────
function detectFormat(content) {
  if (/\[END\]\s+.+\|\s*duration:\s*\d+s\s*\|\s*status:/i.test(content)) return 'ciscope';
  if (/\[INFO\]\s+(?:Building|Tests run:|BUILD SUCCESS|BUILD FAILURE|Total time:)/i.test(content)) return 'maven';
  if (/##\[group\]|##\[error\]|##\[endgroup\]/i.test(content)) return 'github-actions';
  return 'generic';
}

// ─── Main entry point ────────────────────────────────────────────────────────
function parseLog(content) {
  const lines = content.split('\n');
  const format = detectFormat(content);

  let steps = [];
  let detectedTotalTime = 0;
  let parsedBuildStatus = null;

  if (format === 'ciscope') {
    steps = parseCIScopeFormat(lines);

  } else if (format === 'maven') {
    const result = parseMavenJenkinsFormat(content, lines);
    steps = result.steps;
    detectedTotalTime = result.totalBuildTime;
    parsedBuildStatus = result.buildSuccess ? 'success' : result.buildFailure ? 'failed' : null;

  } else if (format === 'github-actions') {
    steps = parseGitHubActionsFormat(lines);

  } else {
    steps = parseGenericFormat(content, lines);
  }

  // If we still have nothing useful (only fallback empty/zero steps)
  if (steps.length === 0 || (steps.length === 1 && steps[0].time === 0 && steps[0].name === 'Unknown Pipeline')) {
    const genericResult = parseGenericFormat(content, lines);
    if (genericResult.length > 0 && genericResult[0].time > 0) {
      steps = genericResult;
    } else {
      // Signal that this log couldn't be meaningfully parsed
      return [{
        name: 'Unrecognized Log Format',
        time: 0,
        status: 'unknown',
        retries: 0,
        isFlaky: false,
        unparseable: true,
      }];
    }
  }

  // Attach metadata for downstream use
  steps._detectedFormat = format;
  steps._detectedTotalTime = detectedTotalTime;
  steps._parsedBuildStatus = parsedBuildStatus;

  return steps;
}

module.exports = { parseLog, detectFormat };
