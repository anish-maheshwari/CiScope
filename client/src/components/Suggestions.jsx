const priorityColor = { high: 'var(--red)', medium: 'var(--orange)', low: 'var(--green)' };
const priorityBg   = { high: 'rgba(248,81,73,0.08)', medium: 'rgba(227,179,65,0.08)', low: 'rgba(63,185,80,0.08)' };

export default function Suggestions({ suggestions = [] }) {
  if (!suggestions.length) return null;

  return (
    <div
      className="anim-fade-up anim-delay-4 rounded-2xl p-5"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <h2 className="font-semibold mb-4" style={{ color: 'var(--text)' }}>
        💡 Actionable Fixes
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {suggestions.map((s, i) => (
          <div
            key={i}
            className="rounded-xl p-4 flex gap-3"
            style={{
              background: priorityBg[s.priority] || 'rgba(88,166,255,0.05)',
              border: `1px solid ${priorityColor[s.priority] || 'var(--border)'}30`,
            }}
          >
            <span className="text-2xl shrink-0">{s.icon}</span>
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>
                  {s.text}
                </p>
                {s.priority === 'high' && (
                  <span
                    className="text-xs px-1.5 py-0.5 rounded font-medium"
                    style={{ background: 'rgba(248,81,73,0.12)', color: 'var(--red)' }}
                  >
                    High Impact
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                {s.impact}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
