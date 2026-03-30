export default function FlakyList({ flakySteps = [], steps = [] }) {
  const detail = flakySteps
    .map((name) => steps.find((s) => s.name === name))
    .filter(Boolean);

  return (
    <div
      className="anim-fade-up anim-delay-3 rounded-2xl p-5 h-full"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <h2 className="font-semibold mb-4" style={{ color: 'var(--text)' }}>
        🔄 Flaky Steps
      </h2>

      {detail.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <span className="text-4xl mb-3">🎉</span>
          <p className="font-medium" style={{ color: 'var(--green)' }}>
            No flaky steps detected
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            All steps passed reliably
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {detail.map((step) => (
            <div
              key={step.name}
              className="rounded-xl p-4"
              style={{
                background: 'rgba(227,179,65,0.06)',
                border: '1px solid rgba(227,179,65,0.25)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-sm leading-snug" style={{ color: 'var(--text)' }}>
                  {step.name}
                </p>
                <span
                  className="text-xs px-2 py-0.5 rounded-full font-medium shrink-0"
                  style={{
                    background: 'rgba(227,179,65,0.12)',
                    color: 'var(--orange)',
                    border: '1px solid rgba(227,179,65,0.3)',
                  }}
                >
                  Flaky
                </span>
              </div>
              <div className="mt-2 flex gap-4 text-xs" style={{ color: 'var(--muted)' }}>
                <span>⏱ {step.time}s total</span>
                {step.retries > 0 && <span>🔁 {step.retries} retry</span>}
                <span
                  style={{
                    color: step.status === 'success' ? 'var(--green)' : 'var(--red)',
                  }}
                >
                  {step.status === 'success' ? '✅ Passed after retry' : '❌ Still failing'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
