# 🛡️ MiniSBOM

> A dependency vulnerability scanner built to prove a point — that knowing what's inside your software shouldn't take 48 hours.

![CI](https://github.com/rirumel/minisbom/actions/workflows/ci.yml/badge.svg)
![E2E](https://github.com/rirumel/minisbom/actions/workflows/e2e.yml/badge.svg)

---

## Why this exists

The **Cyber Resilience Act** comes into full effect in December 2027. From that point, software manufacturers who cannot demonstrate the security of their products lose market access in the EU. Most teams are not ready — not because they lack knowledge, but because they spend 80% of their time searching, mapping, and documenting instead of actually doing security.

MiniSBOM is a small but focused answer to that problem. Paste or upload a `package.json` or `requirements.txt`, and within seconds you get a full CVE breakdown of every dependency — with AI-powered remediation guidance per vulnerability, and a downloadable audit report.

It won't replace a full SBOM pipeline. But it will tell you, right now, whether your software has a known vulnerability sitting in it unnoticed.

---

## Live Demo

| Environment | URL |
|---|---|
| Vercel Preview | [https://minisbom.vercel.app/](https://minisbom.vercel.app/) |

---

## What it does

- **CVE Detection** — real-time lookup against the [OSV.dev](https://osv.dev) vulnerability database (free, no auth required)
- **AI Remediation** — per-vulnerability fix guidance powered by Anthropic Claude: what it means, exact fix steps, risk if unpatched, estimated effort
- **Dual ecosystem support** — scans both `npm` (package.json) and `PyPI` (requirements.txt)
- **Audit Export** — download the full scan result as a structured JSON report
- **Bilingual UI** — English and German, because the target market is German enterprise
- **Dark / Light theme** — user preference, persisted across navigation
- **CRA-aligned framing** — built with the Cyber Resilience Act vocabulary in mind

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Charts | Recharts |
| Vulnerability Data | OSV.dev REST API |
| AI Insights | Anthropic Claude (`@anthropic-ai/sdk`) |
| Unit & Integration Testing | Vitest + coverage via v8 |
| End-to-End Testing | Playwright |
| CI/CD | GitHub Actions |
| Deployment | Vercel |

---

## Quality & CI

This project treats testing and CI/CD as first-class concerns, not afterthoughts.

### Test layers

```
tests/
├── unit/
│   ├── parsers.test.ts       # parsePackageJson, parseRequirementsTxt, cleanVersion
│   └── severity.test.ts      # cvssScoreToLevel, extractSeverity, extractFixedVersion, SEVERITY_CONFIG
├── integration/
│   └── scan-api.test.ts      # /api/scan route with mocked OSV responses (7 scenarios)
└── e2e/
    └── scan-flow.spec.ts     # Full browser flow: home → paste → scan → dashboard
```

### Run tests locally

```bash
# Unit + integration (Vitest)
npm run test:unit

# With coverage report
npm run test:coverage

# E2E (Playwright — requires a running build)
npm run test:e2e

# Interactive E2E UI
npm run test:e2e:ui
```

### CI/CD Pipelines

**`ci.yml`** — runs on every push and every pull request:
```
Checkout → Install → ESLint → TypeScript check → Unit & Integration Tests → Build
```
No broken code reaches `main`. Period.

**`e2e.yml`** — runs on every push to `main` and via manual trigger:
```
Checkout → Install → Playwright browsers → Build → E2E Tests → Upload report artifact
```

Failure screenshots and Playwright HTML reports are uploaded as GitHub artifacts on every run.

---

## Run locally

### Prerequisites

- Node.js 20+
- An [Anthropic API key](https://console.anthropic.com) for AI insights

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/rirumel/minisbom.git
cd minisbom

# 2. Install dependencies
npm install

# 3. Add your API key
cp .env.example .env.local
# Then edit .env.local and set ANTHROPIC_API_KEY=your_key_here

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes (for AI insights) | Your Anthropic API key — server-side only, never exposed to the browser |

> The API key is read exclusively in the `/api/insights` server route. It is never bundled into the client. Make sure `.env.local` is in your `.gitignore` (it is by default with Next.js).

---

## Project structure

```
minisbom/
├── app/
│   ├── page.tsx                  # Landing page — input & file upload
│   ├── dashboard/
│   │   └── page.tsx              # Scan results dashboard
│   └── api/
│       ├── scan/route.ts         # OSV.dev batch query endpoint
│       └── insights/route.ts     # Anthropic Claude remediation endpoint
├── lib/
│   └── types.ts                  # Shared TypeScript types & severity config
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── e2e.yml
├── vitest.config.ts
└── playwright.config.ts
```

---

## Security notes

- The Anthropic API key lives **only on the server** — in `.env.local` locally, and in Vercel encrypted environment variables in production
- `.env.local` is git-ignored by default — never commit it
- All OSV.dev queries are made server-side via the `/api/scan` route
- No user data is stored anywhere — sessions are ephemeral via `sessionStorage`

---

## Author

Built by [Rayhanul Rumel](https://www.linkedin.com/in/rayhanul-islam-rumel-521722a6/) — Full-Stack Developer based in Saarbrücken, Germany.

This project was built as a portfolio piece to explore the problem space of software supply chain security and SBOM tooling — areas I find genuinely important as the EU's Cyber Resilience Act approaches.

---

## License

MIT
