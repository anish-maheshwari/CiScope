const fs = require('fs');
const path = require('path');
const { parseLog, detectFormat } = require('./server/services/logParser');
const { analyze } = require('./server/services/analyzer');
const { score } = require('./server/services/scorer');
const { generateSuggestions, generateKeyInsight } = require('./server/services/suggestionEngine');

const logPath = path.join(__dirname, 'sample-logs', '#41.txt');
const content = fs.readFileSync(logPath, 'utf-8');

console.log('=== Format Detection ===');
console.log('Format:', detectFormat(content));

const steps = parseLog(content);
console.log('\n=== Parsed Steps ===');
steps.forEach(s => console.log(` - ${s.name}: ${s.time}s [${s.status}] flaky=${s.isFlaky} unparseable=${!!s.unparseable}`));
console.log('_detectedTotalTime:', steps._detectedTotalTime);

const { totalTime, slowestStep, flakySteps } = analyze(steps);
console.log('\n=== Analysis ===');
console.log('Total Time:', totalTime, 's (' + Math.floor(totalTime/60) + 'm ' + (totalTime%60) + 's)');
console.log('Slowest Step:', slowestStep);
console.log('Flaky Steps:', flakySteps);

const healthScore = score(steps, totalTime, flakySteps);
console.log('\n=== Score ===');
console.log('CI Health Score:', healthScore + '/100');

const insight = generateKeyInsight(steps, totalTime, flakySteps, slowestStep);
console.log('\n=== Key Insight ===');
console.log(insight);

const suggestions = generateSuggestions(steps, totalTime, flakySteps, slowestStep);
console.log('\n=== Suggestions ===');
suggestions.forEach((s, i) => console.log(`${i+1}. ${s.icon} ${s.text} [${s.priority}]\n   → ${s.impact}`));
