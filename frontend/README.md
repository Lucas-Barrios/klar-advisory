# Klar — website

Next.js 16 (App Router, React 19, Tailwind v4) for klaradvisory.de: the candidate
check and report, the employer page and portal, and the consultant dashboard.
It talks only to the Klar API; it never connects to the database.

Read [AGENTS.md](AGENTS.md) before writing code: this Next.js version differs from
older docs. Architecture: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md).
Conventions: [CONTRIBUTING.md](../CONTRIBUTING.md).

```bash
npm ci
cp .env.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                    # http://localhost:3000

npm run lint && npm run format:check
npm run build && npm run typecheck
npm run test:e2e               # Playwright smoke tests against the build
```
