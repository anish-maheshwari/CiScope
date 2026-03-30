import KeyInsight from './KeyInsight.jsx';
import SummaryCards from './SummaryCards.jsx';
import ComparisonPanel from './ComparisonPanel.jsx';
import StepChart from './StepChart.jsx';
import FlakyList from './FlakyList.jsx';
import Suggestions from './Suggestions.jsx';

export default function Dashboard({ result, previous }) {
  return (
    <main className="max-w-7xl mx-auto px-6 py-8 space-y-5">
      {/* 1. Key Insight — always first */}
      <KeyInsight insight={result.keyInsight} score={result.score} />

      {/* 2. Summary Cards */}
      <SummaryCards result={result} />

      {/* 3. Before vs After — only when previous scan exists */}
      {previous && <ComparisonPanel current={result} previous={previous} />}

      {/* 4. Chart + Flaky list — side by side on wide screens */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <StepChart steps={result.steps} totalTime={result.totalTime} />
        </div>
        <div>
          <FlakyList flakySteps={result.flakySteps} steps={result.steps} />
        </div>
      </div>

      {/* 5. Suggestions */}
      <Suggestions suggestions={result.suggestions} />

      {/* Footer */}
      <div className="pt-4 pb-2 text-center text-xs" style={{ color: 'var(--muted)' }}>
        CIScope · CI Pipeline X-Ray · DX-Ray Hackathon 2026
      </div>
    </main>
  );
}
