import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Dashboard from '../components/Dashboard.jsx';

export default function Result() {
  const [result, setResult] = useState(null);
  const [previous, setPrevious] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const r = localStorage.getItem('ciscope_result');
    if (!r) { navigate('/'); return; }
    setResult(JSON.parse(r));

    const p = localStorage.getItem('ciscope_previous');
    if (p) setPrevious(JSON.parse(p));
  }, [navigate]);

  if (!result) return null;

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* ── Sticky Nav ── */}
      <nav
        className="border-b sticky top-0 z-50"
        style={{
          borderColor: 'var(--border)',
          background: 'rgba(22,27,34,0.92)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 hover:opacity-75 transition-opacity"
            >
              <span className="text-xl">🔬</span>
              <span className="font-bold" style={{ color: 'var(--accent)' }}>
                CIScope
              </span>
            </button>
            <span style={{ color: 'var(--border)' }}>/</span>
            <span className="text-sm" style={{ color: 'var(--muted)' }}>
              Analysis Result
            </span>
            {result.isDemo && (
              <span
                className="text-xs px-2 py-0.5 rounded-full"
                style={{
                  background: 'rgba(227,179,65,0.12)',
                  color: 'var(--orange)',
                  border: '1px solid rgba(227,179,65,0.25)',
                }}
              >
                Demo · {result.demoType === 'optimized' ? 'Optimized Build' : 'Slow Build'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              {result.scannedAt ? new Date(result.scannedAt).toLocaleTimeString() : ''}
            </span>
            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 rounded-lg text-sm font-medium hover:opacity-80 transition-opacity"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                cursor: 'pointer',
              }}
            >
              ↩ Scan Again
            </button>
          </div>
        </div>
      </nav>

      <Dashboard result={result} previous={previous} />
    </div>
  );
}
