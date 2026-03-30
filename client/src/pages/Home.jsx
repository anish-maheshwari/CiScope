import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { scanPipeline, demoScan } from '../services/api.js';
import Upload from '../components/Upload.jsx';

export default function Home() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(null); // 'slow' | 'optimized' | null
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const storeAndNavigate = (result) => {
    const prev = localStorage.getItem('ciscope_result');
    if (prev) localStorage.setItem('ciscope_previous', prev);
    localStorage.setItem('ciscope_result', JSON.stringify(result));
    navigate('/result');
  };

  const handleScan = async () => {
    if (!file || loading) return;
    setLoading(true);
    setError(null);
    try {
      const result = await scanPipeline(file);
      storeAndNavigate(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = useCallback(async (type) => {
    setDemoLoading(type);
    setError(null);
    try {
      const result = await demoScan(type);
      storeAndNavigate(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setDemoLoading(null);
    }
  }, []);

  const busy = loading || !!demoLoading;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
      {/* ── Navbar ── */}
      <nav
        className="border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔬</span>
            <span className="font-bold text-lg" style={{ color: 'var(--accent)' }}>
              CIScope
            </span>
            <span
              className="text-xs px-2 py-0.5 rounded-full font-mono"
              style={{
                background: 'rgba(88,166,255,0.1)',
                color: 'var(--accent)',
                border: '1px solid rgba(88,166,255,0.25)',
              }}
            >
              v1.0
            </span>
          </div>
          <span className="text-sm" style={{ color: 'var(--muted)' }}>
            CI Pipeline X-Ray · Track A
          </span>
        </div>
      </nav>

      {/* ── Hero ── */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16">
        {/* Badge */}
        <div
          className="anim-fade-up inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-6"
          style={{
            background: 'rgba(57,208,216,0.08)',
            color: 'var(--cyan)',
            border: '1px solid rgba(57,208,216,0.2)',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: 'var(--cyan)', animation: 'pulseGlow 2s infinite' }}
          />
          DX-Ray Hackathon · Build & CI Scanner
        </div>

        {/* Heading */}
        <h1
          className="anim-fade-up anim-delay-1 text-center font-black leading-tight mb-4"
          style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)' }}
        >
          X-Ray Your{' '}
          <span
            style={{
              background: 'linear-gradient(135deg, #58a6ff 0%, #39d0d8 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            CI Pipeline
          </span>
        </h1>
        <p
          className="anim-fade-up anim-delay-2 text-center max-w-lg mb-10 text-lg"
          style={{ color: 'var(--muted)' }}
        >
          Upload a CI log and instantly see bottlenecks, flaky steps, a health score, and
          actionable fixes. No signup. No setup.
        </p>

        {/* Upload + Actions */}
        <div className="anim-fade-up anim-delay-3 w-full max-w-2xl">
          <Upload onFileSelect={setFile} file={file} disabled={busy} />

          {error && (
            <div
              className="mt-3 px-4 py-3 rounded-lg text-sm"
              style={{
                background: 'rgba(248,81,73,0.08)',
                color: 'var(--red)',
                border: '1px solid rgba(248,81,73,0.2)',
              }}
            >
              ⚠️ {error}
            </div>
          )}

          {/* CTA buttons */}
          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleScan}
              disabled={!file || busy}
              className="flex-1 py-3.5 px-6 rounded-xl font-semibold text-sm transition-all duration-200"
              style={{
                background:
                  file && !busy
                    ? 'linear-gradient(135deg, #58a6ff 0%, #39d0d8 100%)'
                    : 'var(--card)',
                color: file && !busy ? '#0d1117' : 'var(--muted)',
                cursor: file && !busy ? 'pointer' : 'not-allowed',
                border: '1px solid transparent',
              }}
            >
              {loading ? '⏳ Scanning…' : '🔍 Scan Pipeline'}
            </button>

            <button
              onClick={() => handleDemo('slow')}
              disabled={busy}
              className="flex-1 py-3.5 px-5 rounded-xl font-medium text-sm transition-all duration-200 hover:opacity-80"
              style={{
                background: 'var(--card)',
                color: 'var(--text)',
                border: '1px solid var(--border)',
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {demoLoading === 'slow' ? '⏳ Loading…' : '🎮 Demo — Slow Build'}
            </button>

            <button
              onClick={() => handleDemo('optimized')}
              disabled={busy}
              className="flex-1 py-3.5 px-5 rounded-xl font-medium text-sm transition-all duration-200 hover:opacity-80"
              style={{
                background: 'var(--card)',
                color: 'var(--text)',
                border: '1px solid var(--border)',
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              {demoLoading === 'optimized' ? '⏳ Loading…' : '✅ Demo — Optimized Build'}
            </button>
          </div>

          <p className="text-center text-xs mt-4" style={{ color: 'var(--muted)' }}>
            Supports GitHub Actions, GitLab CI, Jenkins, and CIScope-format logs · Max 10 MB
          </p>
        </div>

        {/* Feature pills */}
        <div className="anim-fade-up anim-delay-4 flex flex-wrap justify-center gap-3 mt-12">
          {[
            { icon: '🎯', label: 'Bottleneck Detection' },
            { icon: '🔄', label: 'Flaky Step Analysis' },
            { icon: '📊', label: 'CI Health Score' },
            { icon: '⚡', label: 'Actionable Fixes' },
            { icon: '📈', label: 'Before vs After' },
          ].map((f) => (
            <div
              key={f.label}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-sm"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                color: 'var(--muted)',
              }}
            >
              <span>{f.icon}</span>
              <span>{f.label}</span>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
