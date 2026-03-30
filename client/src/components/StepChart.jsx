import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ResponsiveContainer,
} from 'recharts';

function stepColor(step) {
  if (step.isSlowest) return '#f85149'; // red — bottleneck
  if (step.isFlaky)   return '#e3b341'; // orange — flaky
  return '#3fb950';                      // green — healthy
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const s = payload[0].payload;
  return (
    <div
      className="rounded-xl px-4 py-3 text-sm"
      style={{ background: 'var(--surface)', border: '1px solid var(--border)', maxWidth: 240 }}
    >
      <p className="font-semibold mb-1" style={{ color: 'var(--text)' }}>{s.name}</p>
      <p style={{ color: 'var(--muted)' }}>Duration: <span style={{ color: 'var(--text)' }}>{s.time}s</span></p>
      <p style={{ color: 'var(--muted)' }}>Status: <span style={{ color: stepColor(s) }}>{s.isSlowest ? '🎯 Bottleneck' : s.isFlaky ? '⚠️ Flaky' : '✅ Healthy'}</span></p>
      {s.retries > 0 && <p style={{ color: 'var(--orange)' }}>Retried {s.retries}×</p>}
    </div>
  );
}

function Badge({ label, color, bg }) {
  return (
    <span
      className="text-xs px-2 py-0.5 rounded-full font-medium"
      style={{ background: bg, color, border: `1px solid ${color}40` }}
    >
      {label}
    </span>
  );
}

export default function StepChart({ steps = [], totalTime }) {
  if (!steps.length) return null;

  return (
    <div
      className="anim-fade-up anim-delay-2 rounded-2xl p-5"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold" style={{ color: 'var(--text)' }}>
          📊 Step Duration Breakdown
        </h2>
        <div className="flex gap-2">
          <Badge label="🎯 Bottleneck" color="var(--red)" bg="rgba(248,81,73,0.1)" />
          <Badge label="⚠️ Flaky" color="var(--orange)" bg="rgba(227,179,65,0.1)" />
          <Badge label="✅ Healthy" color="var(--green)" bg="rgba(63,185,80,0.1)" />
        </div>
      </div>

      <ResponsiveContainer width="100%" height={Math.max(180, steps.length * 46)}>
        <BarChart
          data={steps}
          layout="vertical"
          margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}s`}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={160}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(88,166,255,0.05)' }} />
          <Bar dataKey="time" radius={[0, 6, 6, 0]} maxBarSize={28}>
            {steps.map((s, i) => (
              <Cell key={i} fill={stepColor(s)} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
