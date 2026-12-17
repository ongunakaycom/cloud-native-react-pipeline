# ☁️ Cloud-Native ReactOps Pipeline

[![CI & Container Security](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/ci.yml/badge.svg)](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/ci.yml)
[![Build, Scan & Publish to GHCR](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/deploy.yml/badge.svg)](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/deploy.yml)
[![OpenSSF Scorecard](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/scorecard.yml/badge.svg)](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/scorecard.yml)
[![Code Scanning](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/codeql.yml/badge.svg)](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/codeql.yml)
[![Latest Release](https://img.shields.io/github/v/release/ongunakaycom/cloud-native-react-pipeline?label=Latest%20Release)](https://github.com/ongunakaycom/cloud-native-react-pipeline/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![GHCR Package](https://img.shields.io/badge/GHCR-Published-2496ED?logo=github&logoColor=white)](https://github.com/ongunakaycom/cloud-native-react-pipeline/pkgs/container/cloud-native-react-pipeline)

A production-grade React 19 application demonstrating modern containerization, a hardened nginx runtime, and automated DevSecOps CI/CD publishing to GitHub Container Registry (GHCR). Built with **Vite 6**, **Vitest 5**, and **ESLint 9** (flat config).

## 🔗 Live

| Environment | URL |
|-------------|-----|
| **Edge (Vercel)** | https://docker-react-rosy.vercel.app |
| **Container Image** | `ghcr.io/ongunakaycom/cloud-native-react-pipeline:latest` |

## 📡 Live GitHub Actions Telemetry

The dashboard (`/`) fetches live pipeline telemetry from the unauthenticated GitHub Actions API:

- `GET /actions/runs?per_page=15` (prefers the `Build, Scan & Publish to GHCR` workflow)
- `GET /actions/runs/{id}/jobs` for step-level pipeline stages
- Falls back to `public/pipeline-data.json` snapshot on network error or HTTP `403`/`429` rate limit
- Header badge shows `● LIVE · GITHUB API` when live, `● SNAPSHOT` on fallback
- Polls every 60s only while the tab is visible (stays within the 60 req/hr unauthenticated limit)
- Image fields (`sizeMB`, `digest`, `security`) are always populated from the snapshot so no card renders `NaN`/`undefined`

Tests mock `global.fetch`; run `CI=true npm test` and `npm run build` to verify.

## 🏛️ Architecture & Request Flow

```mermaid
flowchart TD
    A[Developer: signed git push / PR] --> B{GitHub Actions}
    B -->|Pull Request| C[CI & Container Security<br/>npm ci · CI=true npm test · npm run build<br/>npm audit = 0 · Trivy SARIF scan<br/>codeql-action/upload-sarif (SHA-pinned)]
    C -->|Pass| D[Merge to main]
    D --> E[Build, Scan & Publish to GHCR<br/>Lint & Unit Tests<br/>Docker Buildx · Trivy scan<br/>SLSA provenance + CycloneDX SBOM<br/>GHCR publish via GITHUB_TOKEN]
    E --> F[ghcr.io/ongunakaycom/<br/>cloud-native-react-pipeline<br/>nginx-unprivileged hardened]
    F --> G[Vercel Production Deploy<br/>https://docker-react-rosy.vercel.app]
    style A fill:#e1f5e1,stroke:#333
    style F fill:#fff4e1,stroke:#333
    style G fill:#e1f5e1,stroke:#333
```

## 🔑 Key Engineering & DevSecOps Highlights

### Migration: CRA → Vite + Vitest + ESLint 9

- Replaced `react-scripts` + `jest` with **Vite 6**, **Vitest 5**, **ESLint 9 flat config**
- All `src/` files migrated `.js` → `.jsx`
- `vite.config.js` builds to `outDir: "build"`; `public/index.html` loads `/src/index.jsx` via module script
- `npm audit --audit-level=high` → **0 vulnerabilities**
- `npm run lint` — clean; `npm test` — 3/3 passing; `npm run build` — clean

### Multi-Stage Hardened Container

| Stage | Base Image (digest-pinned) | Purpose |
|-------|---------------------------|---------|
| **Build** | `node:22-alpine@sha256:83d923…` | `npm ci` + `npm run build`; React bundle output |
| **Runtime** | `nginxinc/nginx-unprivileged:alpine-slim@sha256:a8cb0f3…` | Non-root nginx serving static assets on port 8080 |

Runtime hardening applied at build time:

- Distroless-style non-root runtime (`nginxinc/nginx-unprivileged`, uid 101)
- Custom `docker/nginx.conf` copied over the default config
- Container port `8080`; `/healthz` endpoint for orchestrator probes
- `read_only` root filesystem with `tmpfs` for `/var/cache/nginx`, `/var/run`, `/tmp` (docker-compose)
- `security_opt: no-new-privileges:true` (docker-compose)
- `HEALTHCHECK` via `wget` to `/healthz`

### Automated CI/CD & Supply-Chain Security

All GitHub Actions are **40-char SHA-pinned** (no `@master`, no `|| true`, no `exit-code: '0'`):

1. **CI & Container Security** (`.github/workflows/ci.yml`) — runs on PRs to `main`:
   - Lint → Test → Build → Trivy filesystem scan (`CRITICAL,HIGH`, `exit-code: '1'`)
   - SARIF results uploaded to the GitHub Security tab
2. **Code Scanning** (`.github/workflows/codeql.yml`) — CodeQL analysis on push/PR/schedule
3. **OpenSSF Scorecard** (`.github/workflows/scorecard.yml`) — Scorecard on push/schedule, results published as SARIF
4. **Build, Scan & Publish to GHCR** (`.github/workflows/deploy.yml`) — runs on push to tags `v*`:
   - Lint & Unit Tests → Docker Buildx build → GHCR login → SBOM (`sbom: true`) + SLSA Build Provenance (`provenance: true`, `id-token: write`)
   - Trivy image scan (`CRITICAL,HIGH`, `exit-code: '1'`) with SARIF upload

Additional supply-chain controls:

- **Dependabot** (`.github/dependabot.yml`): weekly grouped npm updates; major updates ignored
- **Trivy** container scanning with SARIF integration into GitHub Security
- **SLSA Build Provenance** + **CycloneDX SBOM** on every release build
- **Secret Scanning + Push Protection** enabled on the repository
- **`SECURITY.md`**: private vulnerability reporting via GitHub Security Advisories
- **Zero-Bypass + `required_signatures` branch rulesets** on `main`
- **SSH commit/tag signing** enforced (`gpg.format=ssh`, `commit.gpgsign=true`, `tag.gpgsign=true`)

### Hardened nginx Headers (from `docker/nginx.conf`)

- `X-Frame-Options: SAMEORIGIN`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://api.github.com; frame-ancestors 'self'; base-uri 'self'; form-action 'self'`

(`X-XSS-Protection` intentionally omitted — deprecated.)

SPA fallback routing (`try_files $uri $uri/ /index.html`) and 1-year immutable caching for static assets.

## 🗂️ Project Structure

```
.
├── .github/
│   ├── CODEOWNERS
│   ├── CONTRIBUTING.md
│   ├── dependabot.yml          # Weekly grouped dependency updates
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── ci.yml              # CI & Container Security (PRs)
│       ├── codeql.yml          # CodeQL scanning
│       ├── scorecard.yml       # OpenSSF Scorecard
│       └── deploy.yml          # Build, Scan & Publish to GHCR (tags v*)
├── docker/
│   └── nginx.conf              # Hardened nginx: security headers, /healthz, SPA fallback
├── src/                        # React 19 source (all .jsx)
├── public/                     # Static assets (manifest, pipeline-data.json)
├── index.html                  # Vite entry (module script loads /src/index.jsx)
├── .dockerignore               # Trimmed build context
├── .gitignore
├── docker-compose.yml          # Local orchestration: read-only fs, non-root, healthcheck
├── Dockerfile                  # Multi-stage build: node:22-alpine → nginx-unprivileged (digests)
├── eslint.config.js            # ESLint 9 flat config
├── LICENSE                     # MIT
├── package.json                # Vite 6, Vitest 5, ESLint 9, React 19.3.1
├── package-lock.json
├── README.md
├── SECURITY.md                 # Private vulnerability reporting policy
├── vite.config.js              # Vite + Vitest config (outDir: build)
└── vercel.json                 # Edge build (outputDirectory: build, framework: vite)
```

## 🚀 Quick Start

### Local (Vite dev server)

```bash
npm ci --no-audit --no-fund
npm run dev                   # http://localhost:5173
CI=true npm test              # Vitest unit tests
npm run build                 # Production bundle to /build
npm run lint                  # ESLint 9 flat config
npm audit --audit-level=high  # Dependency vulnerability audit (expect 0)
```

### Local (Docker)

```bash
docker compose up --build    # → http://localhost:8080
```

### Pull the Prebuilt Image from GHCR

```bash
docker pull ghcr.io/ongunakaycom/cloud-native-react-pipeline:latest
docker run -p 8080:8080 ghcr.io/ongunakaycom/cloud-native-react-pipeline:latest
# → http://localhost:8080
```

## 🧪 Testing & Scanning

```bash
CI=true npm test              # Vitest unit tests
npm run lint                  # ESLint
npm run build                 # Vite production build
npm audit --audit-level=high  # 0 vulnerabilities expected
```

Trivy container scans run in CI and on release, with SARIF results uploaded to the GitHub Security tab.

## 🔐 Release & Signing

Every commit and tag is GPG/SSH-signed. Releases are created from signed annotated tags (`v1.2.0`) with SLSA Build Provenance and a CycloneDX SBOM attached. Verify an attestation:

```bash
gh attestation verify <container-image-digest> --owner ongunakaycom
```

## 📄 License

MIT — see [LICENSE](./LICENSE).

---

**Ongun Akay** — Senior Cloud & DevOps Engineer  
🌐 [ongunakay.com](https://ongunakay.com) · 💼 [LinkedIn](https://linkedin.com/in/ongunakay) · 🧑‍💻 [GitHub](https://github.com/ongunakaycom) · 📧 info@ongunakay.com
