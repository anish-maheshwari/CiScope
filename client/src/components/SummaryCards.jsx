function fmtTime(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function ScoreRing({ score }) {
  const r = 40;
  const circ = 2 * Math.PI * r; // ≈ 251
  const offset = circ - (score / 100) * circ;
  const color = score >= 80 ? 'var(--green)' : score >= 55 ? 'var(--orange)' : 'var(--red)';

  return (
    <svg width="100" height="100" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--border)" strokeWidth="8" />
      <circle
        cx="50" cy="50" r={r} fill="none"
        stroke={color} strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(0.34,1.56,0.64,1)' }}
      />
    </svg>
  );
}

function Card({ icon, label, value, sub, accent, delay = '0s', extraClass = '' }) {
  return (
    <div
      className={`anim-fade-up rounded-2xl p-5 ${extraClass}`}
      style={{ background: 'var(--card)', border: '1px solid var(--border)', animationDelay: delay }}
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl">{icon}</span>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>{label}</p>
          <p className="text-2xl font-bold truncate" style={{ color: accent || 'var(--text)' }}>{value}</p>
          {sub && <p className="text-xs mt-1 truncate" style={{ color: 'var(--muted)' }}>{sub}</p>}
        </div>
      </div>
    </div>
  );
}

export default function SummaryCards({ result }) {
  const { totalTime, score, slowestStep, flakySteps = [], steps = [], stepCount } = result;
  const slowStep = steps.find((s) => s.name === slowestStep);
  const slowPct = totalTime > 0 && slowStep ? Math.round((slowStep.time / totalTime) * 100) : 0;

  const scoreColor = score >= 80 ? 'var(--green)' : score >= 55 ? 'var(--orange)' : 'var(--red)';

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Health Score */}
      <div
        className="anim-fade-up col-span-2 lg:col-span-1 rounded-2xl p-5 flex flex-col items-center justify-center"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--muted)' }}>
          CI Health Score
        </p>
        <div className="relative flex items-center justify-center">
          <ScoreRing score={score} />
          <div className="absolute text-center">
            <span className="text-xl font-black" style={{ color: scoreColor }}>{score}</span>
            <span className="text-xs block" style={{ color: 'var(--muted)' }}>/100</span>
          </div>
        </div>
      </div>

      <Card
        icon="⏱️"
        label="Total Build Time"
        value={fmtTime(totalTime)}
        sub={totalTime > 600 ? '⚠️ Exceeds 10 min target' : '✅ Within target'}
        delay="0.1s"
      />
      <Card
        icon="🎯"
        label="Slowest Step"
        value={slowestStep || '—'}
        sub={slowPct > 0 ? `${slowPct}% of build time` : 'No data'}
        accent={slowPct >= 40 ? 'var(--red)' : undefined}
        delay="0.2s"
        extraClass={slowPct >= 40 ? 'pulse-red' : ''}
      />
      <Card
        icon="🔄"
        label="Flaky Steps"
        value={flakySteps.length}
        sub={flakySteps.length > 0 ? flakySteps.join(', ') : 'None detected ✅'}
        accent={flakySteps.length > 0 ? 'var(--orange)' : 'var(--green)'}
        delay="0.3s"
      />
    </div>
  );
}
