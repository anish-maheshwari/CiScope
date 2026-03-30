function Delta({ value, unit = '', invertGood = false, prefix = '' }) {
  // invertGood: true means lower is better (e.g., build time)
  const improved = invertGood ? value < 0 : value > 0;
  const neutral = value === 0;
  const color = neutral ? 'var(--muted)' : improved ? 'var(--green)' : 'var(--red)';
  const arrow = neutral ? '►' : improved ? '▲' : '▼';
  const sign = value > 0 ? '+' : '';

  return (
    <span className="font-bold" style={{ color }}>
      {arrow} {sign}{prefix}{value}{unit}
    </span>
  );
}

function fmtTime(s) {
  if (Math.abs(s) < 60) return `${s}s`;
  const m = Math.floor(Math.abs(s) / 60);
  const rem = Math.abs(s) % 60;
  const sign = s < 0 ? '-' : '+';
  return `${sign}${m}m${rem > 0 ? ` ${rem}s` : ''}`;
}

export default function ComparisonPanel({ current, previous }) {
  const timeDiff = current.totalTime - previous.totalTime;
  const scoreDiff = current.score - previous.score;
  const flakyDiff = current.flakySteps.length - previous.flakySteps.length;

  const improved = timeDiff < 0 || scoreDiff > 0 || flakyDiff < 0;

  return (
    <div
      className="anim-fade-up anim-delay-1 rounded-2xl p-5"
      style={{
        background: improved
          ? 'rgba(63,185,80,0.05)'
          : 'rgba(248,81,73,0.05)',
        border: `1px solid ${improved ? 'rgba(63,185,80,0.25)' : 'rgba(248,81,73,0.25)'}`,
      }}
    >
      <div className="flex items-center gap-2 mb-4">
        <span className="text-xl">{improved ? '📈' : '📉'}</span>
        <h2 className="font-semibold" style={{ color: 'var(--text)' }}>
          Performance Comparison
        </h2>
        <span
          className="text-xs px-2 py-0.5 rounded-full"
          style={{
            background: improved ? 'rgba(63,185,80,0.1)' : 'rgba(248,81,73,0.1)',
            color: improved ? 'var(--green)' : 'var(--red)',
            border: `1px solid ${improved ? 'rgba(63,185,80,0.3)' : 'rgba(248,81,73,0.3)'}`,
          }}
        >
          {improved ? 'Improved vs Previous' : 'Regression vs Previous'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Build Time */}
        <div
          className="rounded-xl p-4 text-center"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <p className="text-xs mb-2 uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Build Time
          </p>
          <div className="text-sm mb-1">
            <span style={{ color: 'var(--muted)' }}>{previous.totalTime}s</span>
            <span style={{ color: 'var(--muted)' }}> → </span>
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{current.totalTime}s</span>
          </div>
          <p className="text-base">
            <Delta value={timeDiff} unit="s" invertGood={true} />
          </p>
          {timeDiff < 0 && (
            <p className="text-xs mt-1" style={{ color: 'var(--green)' }}>
              {Math.round((Math.abs(timeDiff) / previous.totalTime) * 100)}% faster
            </p>
          )}
        </div>

        {/* Health Score */}
        <div
          className="rounded-xl p-4 text-center"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <p className="text-xs mb-2 uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Health Score
          </p>
          <div className="text-sm mb-1">
            <span style={{ color: 'var(--muted)' }}>{previous.score}</span>
            <span style={{ color: 'var(--muted)' }}> → </span>
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{current.score}</span>
          </div>
          <p className="text-base">
            <Delta value={scoreDiff} unit="" invertGood={false} />
          </p>
        </div>

        {/* Flaky Steps */}
        <div
          className="rounded-xl p-4 text-center"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <p className="text-xs mb-2 uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Flaky Steps
          </p>
          <div className="text-sm mb-1">
            <span style={{ color: 'var(--muted)' }}>{previous.flakySteps.length}</span>
            <span style={{ color: 'var(--muted)' }}> → </span>
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{current.flakySteps.length}</span>
          </div>
          <p className="text-base">
            <Delta value={flakyDiff} invertGood={true} />
          </p>
          {flakyDiff < 0 && (
            <p className="text-xs mt-1" style={{ color: 'var(--green)' }}>
              {Math.abs(flakyDiff)} eliminated
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
