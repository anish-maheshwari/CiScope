function getGrade(score) {
  if (score >= 80) return { label: 'Healthy', color: 'var(--green)', bg: 'rgba(63,185,80,0.08)', border: 'rgba(63,185,80,0.25)', emoji: '✅' };
  if (score >= 55) return { label: 'Needs Work', color: 'var(--orange)', bg: 'rgba(227,179,65,0.08)', border: 'rgba(227,179,65,0.25)', emoji: '⚠️' };
  return { label: 'Critical', color: 'var(--red)', bg: 'rgba(248,81,73,0.08)', border: 'rgba(248,81,73,0.25)', emoji: '🚨' };
}

export default function KeyInsight({ insight, score }) {
  const grade = getGrade(score);
  return (
    <div
      className="anim-fade-up rounded-2xl p-5"
      style={{ background: grade.bg, border: `1px solid ${grade.border}` }}
    >
      <div className="flex items-start gap-4">
        <span className="text-3xl mt-0.5" role="img" aria-label="insight">{grade.emoji}</span>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: grade.color }}>
              Key Insight
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: grade.bg, color: grade.color, border: `1px solid ${grade.border}` }}>
              {grade.label}
            </span>
          </div>
          <p className="text-base leading-relaxed" style={{ color: 'var(--text)' }}>{insight}</p>
        </div>
      </div>
    </div>
  );
}
