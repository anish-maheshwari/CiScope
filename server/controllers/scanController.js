const fs = require('fs');
const path = require('path');

const { parseLog } = require('../services/logParser');
const { analyze } = require('../services/analyzer');
const { score } = require('../services/scorer');
const { generateSuggestions, generateKeyInsight } = require('../services/suggestionEngine');

/** POST /api/scan — accepts multipart file upload */
async function scanLog(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Send a .log or .txt file.' });
    }

    const content = fs.readFileSync(req.file.path, 'utf-8');

    // Clean up temp upload
    try { fs.unlinkSync(req.file.path); } catch (_) {}

    const result = processLog(content);
    res.json(result);
  } catch (err) {
    console.error('[scanLog]', err.message);
    res.status(500).json({ error: 'Analysis failed', message: err.message });
  }
}

/** GET /api/demo?type=slow|optimized — loads bundled sample log */
async function demoScan(req, res) {
  try {
    const type = req.query.type === 'optimized' ? 'optimized' : 'slow';
    const fileName = type === 'optimized' ? 'optimized-build.log' : 'slow-build.log';
    const logPath = path.join(__dirname, '../../sample-logs', fileName);

    if (!fs.existsSync(logPath)) {
      return res.status(404).json({ error: `Demo log not found: ${fileName}` });
    }

    const content = fs.readFileSync(logPath, 'utf-8');
    const result = processLog(content);
    // Tag the response so the frontend can label it as a demo
    result.isDemo = true;
    result.demoType = type;
    res.json(result);
  } catch (err) {
    console.error('[demoScan]', err.message);
    res.status(500).json({ error: 'Demo scan failed', message: err.message });
  }
}

/** Core analysis pipeline */
function processLog(content) {
  const steps = parseLog(content);
  const { totalTime, slowestStep, flakySteps } = analyze(steps);
  const healthScore = score(steps, totalTime, flakySteps);
  const suggestions = generateSuggestions(steps, totalTime, flakySteps, slowestStep);
  const keyInsight = generateKeyInsight(steps, totalTime, flakySteps, slowestStep);

  // Annotate each step for easy frontend rendering
  const annotatedSteps = steps.map((step) => ({
    ...step,
    isSlowest: step.name === slowestStep,
    isFlaky: step.isFlaky || flakySteps.includes(step.name),
  }));

  return {
    totalTime,
    slowestStep,
    flakySteps,
    steps: annotatedSteps,
    score: healthScore,
    keyInsight,
    suggestions,
    stepCount: steps.length,
    detectedFormat: steps._detectedFormat || 'unknown',
    scannedAt: new Date().toISOString(),
  };
}

module.exports = { scanLog, demoScan };
