const BASE = '/api';

export async function scanPipeline(file) {
  const form = new FormData();
  form.append('file', file);

  const res = await fetch(`${BASE}/scan`, { method: 'POST', body: form });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Scan failed' }));
    throw new Error(err.error || `Server error ${res.status}`);
  }
  return res.json();
}

export async function demoScan(type = 'slow') {
  const res = await fetch(`${BASE}/demo?type=${type}`);

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Demo failed' }));
    throw new Error(err.error || `Server error ${res.status}`);
  }
  return res.json();
}
