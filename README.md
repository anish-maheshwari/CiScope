# 🔬 CIScope — CI Pipeline X-Ray Dashboard

> **DX-Ray Hackathon 2026 · Track A: Build & CI Scanner**  
> Upload a CI log → instantly see bottlenecks, flaky steps, a health score, and actionable fixes.

**No login. No API keys. No database. It just works.**

---

## 🎮 Live Demo

```
Demo flow (30 seconds):
1. Click "🎮 Demo — Slow Build"  → Score 29/100, 23-min build, flaky tests
2. Click "↩ Scan Again"
3. Click "✅ Demo — Optimized Build" → Score 100/100, 4-min build
4. Watch the "Performance Comparison" panel appear automatically
```

---

## ⚡ Local Setup (5 minutes)

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 18+ | https://nodejs.org |
| npm | 9+ | bundled with Node |
| Git | any | https://git-scm.com |

### Step 1 — Clone

```bash
git clone https://github.com/YOUR_USERNAME/ciscope.git
cd ciscope
```

### Step 2 — Install all dependencies

```bash
# Root (concurrently runner)
npm install

# Backend
cd server && npm install && cd ..

# Frontend
cd client && npm install && cd ..
```

### Step 3 — Run (both server + frontend together)

```bash
npm run dev
```

| Service | URL |
|---------|-----|
| Frontend (Vite) | http://localhost:5173 |
| Backend API | http://localhost:3001 |

> Vite proxies `/api` requests to port 3001 automatically — no CORS config needed.

### Step 4 — Upload a log or use Demo

- Open http://localhost:5173
- Click **"🎮 Demo — Slow Build"** to try without uploading anything

---

## 📦 Supported Log Formats

| Format | Auto-detected? |
|--------|---------------|
| **Jenkins + Maven** (Surefire, TestNG) | ✅ Yes |
| **GitHub Actions** (##[group] markers) | ✅ Yes |
| **GitLab CI / Generic** | ✅ Yes |
| **CIScope native** ([END] Step format) | ✅ Yes |

---

## 📡 API Reference

### `POST /api/scan` — Upload CI log

```bash
curl -X POST http://localhost:3001/api/scan \
  -F "file=@your-ci-build.log"
```

**Response:**
```json
{
  "totalTime": 1405,
  "score": 29,
  "slowestStep": "Install Dependencies",
  "flakySteps": ["Run Unit Tests"],
  "detectedFormat": "ciscope",
  "keyInsight": "\"Install Dependencies\" is consuming 39% of build time — your primary bottleneck.",
  "steps": [{ "name": "Install Dependencies", "time": 542, "status": "success", "isSlowest": true, "isFlaky": false }],
  "suggestions": [{ "icon": "📦", "text": "Enable dependency caching", "impact": "Saves ~515s per build", "priority": "high" }]
}
```

### `GET /api/demo?type=slow|optimized` — Built-in demo

```bash
curl "http://localhost:3001/api/demo?type=slow"
curl "http://localhost:3001/api/demo?type=optimized"
```

---

## 🚀 Deploy to EC2 (One Command)

```bash
# On a fresh Ubuntu 22.04 EC2 instance:
curl -fsSL https://raw.githubusercontent.com/YOUR_USERNAME/ciscope/main/deploy.sh | bash
```

Or manually:

```bash
git clone https://github.com/YOUR_USERNAME/ciscope.git /opt/ciscope
cd /opt/ciscope
chmod +x deploy.sh
./deploy.sh
```

See [`deploy.sh`](./deploy.sh) for full details — sets up Node.js, Apache, PM2, and firewall rules automatically.

---

## 📁 Project Structure

```
ciscope/
├── client/               React 18 + Vite + Tailwind frontend
│   └── src/
│       ├── pages/        Home.jsx, Result.jsx
│       └── components/   Dashboard, SummaryCards, StepChart, FlakyList,
│                         Suggestions, KeyInsight, ComparisonPanel, Upload
├── server/               Express backend
│   ├── services/         logParser.js, analyzer.js, scorer.js, suggestionEngine.js
│   ├── controllers/      scanController.js
│   └── routes/           scanRoutes.js
├── sample-logs/          slow-build.log, optimized-build.log
├── deploy.sh             One-shot EC2 provisioning script
└── package.json          Root runner (concurrently)
```

---

## 🧠 How It Works

```
CI Log → logParser.js (4 formats) → analyzer.js → scorer.js → suggestionEngine.js → JSON
```

1. **Parse** — auto-detects Jenkins/Maven, GitHub Actions, GitLab, or CIScope format
2. **Analyze** — extracts total time, slowest step, flaky steps
3. **Score** — deducts points for slow steps, flaky steps, CDP warnings, test failures
4. **Suggest** — rule-based engine generates actionable fixes with quantified impact

**No AI API keys. No external services. Fully offline-capable.**

---

## 📄 License

MIT — free to use, modify, and distribute.
