# ☁️ Cloud-Native ReactOps Pipeline

[![CI & Container Security](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/ci.yml/badge.svg)](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/ci.yml)
[![Build, Scan & Publish to GHCR](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/deploy.yml/badge.svg)](https://github.com/ongunakaycom/cloud-native-react-pipeline/actions/workflows/deploy.yml)
[![Latest Release](https://img.shields.io/github/v/release/ongunakaycom/cloud-native-react-pipeline?label=Latest%20Release)](https://github.com/ongunakaycom/cloud-native-react-pipeline/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![GHCR Package](https://img.shields.io/badge/GHCR-Published-2496ED?logo=github&logoColor=white)](https://github.com/ongunakaycom/cloud-native-react-pipeline/pkgs/container/cloud-native-react-pipeline)

A production-grade React 18 application demonstrating modern containerization, a hardened nginx runtime, and automated DevSecOps CI/CD publishing to GitHub Container Registry (GHCR).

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
    A[Developer: git push / PR] --> B{GitHub Actions}
    B -->|Pull Request| C[CI & Container Security<br/>npm ci · CI=true npm test · npm run build<br/>Docker build · Trivy SARIF scan<br/>codeql-action/upload-sarif@v4]
    C -->|Pass| D[Merge to main]
    D --> E[Build, Scan & Publish to GHCR<br/>Lint & Unit Tests<br/>Docker Buildx · Trivy scan<br/>GHCR publish via GITHUB_TOKEN]
    E --> F[ghcr.io/ongunakaycom/<br/>cloud-native-react-pipeline<br/>nginx:1.29-alpine hardened]
    F --> G[Vercel Production Deploy<br/>https://docker-react-rosy.vercel.app]
    style A fill:#e1f5e1,stroke:#333
    style F fill:#fff4e1,stroke:#333
    style G fill:#e1f5e1,stroke:#333
```

## 🔑 Key Engineering & DevSecOps Highlights

### Multi-Stage Hardened Container

| Stage | Base Image | Purpose |
|-------|-----------|---------|
| **Build** | `node:20-alpine` | `npm ci` + `npm run build`; React bundle output |
| **Runtime** | `nginx:1.29-alpine` | Minimal nginx serving static assets |

Runtime hardening applied at build time:

- `RUN apk update && apk upgrade --no-cache` — latest Alpine OS security patches baked into the image
- Custom `docker/nginx.conf` copied over the default config
- Non-root runtime: dedicated `appuser`/`appgroup` (`USER appuser`)
- Container port `8080`; `/healthz` endpoint for orchestrator probes
- `read_only` root filesystem with `tmpfs` for `/var/cache/nginx` and `/var/run` (docker-compose)
- `security_opt: no-new-privileges:true` (docker-compose)

### Automated CI/CD & Supply-Chain Security

Two dedicated GitHub Actions workflows:

1. **CI & Container Security** (`.github/workflows/ci.yml`) — runs on PRs to `main`:
   - `Test & Build`: `npm ci --no-audit --no-fund`, `CI=true npm test`, `npm run build`
   - `Docker Build & Trivy Scan`: builds the image, runs Trivy (`aquasecurity/trivy-action@v0.36.0`) for `CRITICAL,HIGH` severities with `ignore-unfixed: true`, uploads SARIF results to the GitHub Security tab via `github/codeql-action/upload-sarif@v4`

2. **Build, Scan & Publish to GHCR** (`.github/workflows/deploy.yml`) — runs on push to `main`, tags `v*`, PRs, and manual dispatch:
   - `Lint & Unit Tests`: `npm ci`, `npm test`, `npm audit --audit-level=high`
   - `Build, Scan & Push`: Docker Buildx, GHCR login via `GITHUB_TOKEN` (`packages: write`), Trivy scan (`ignore-unfixed: true`), multi-tag semver + `latest` push to GHCR

Additional supply-chain controls:

- **Dependabot** (`.github/dependabot.yml`): weekly grouped updates for npm (minor/patch), Docker base images, and GitHub Actions; major updates ignored for `react`, `react-dom`, `react-scripts`
- **Trivy** container scanning with SARIF integration into GitHub Security
- **Secret Scanning + Push Protection** enabled on the repository
- **`SECURITY.md`**: private vulnerability reporting via GitHub Security Advisories; no public disclosure before maintainer triage
- **Branch protection**: `main` requires PRs and status checks

### Hardened nginx Headers (from `docker/nginx.conf`)

- `X-Frame-Options: SAMEORIGIN`
- `X-Content-Type-Options: nosniff`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'`

SPA fallback routing (`try_files $uri $uri/ /index.html`) and 1-year immutable caching for static assets.

## 🗂️ Project Structure

```
.
├── .github/
│   ├── dependabot.yml          # Weekly grouped dependency updates
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── ci.yml              # CI & Container Security (PRs)
│       └── deploy.yml          # Build, Scan & Publish to GHCR (main / tags)
├── docker/
│   └── nginx.conf              # Hardened nginx: security headers, /healthz, SPA fallback
├── src/                        # React 18 source (App.js, components, tests)
├── public/                     # Static assets (index.html, manifest, pipeline-data.json)
├── .dockerignore               # Trimmed build context
├── .gitignore
├── docker-compose.yml          # Local orchestration: read-only fs, non-root, healthcheck
├── Dockerfile                  # Multi-stage build: node:20-alpine → nginx:1.29-alpine
├── LICENSE                     # MIT
├── package.json                # React 18, react-scripts 5.0.1, nth-check override
├── package-lock.json
├── README.md
├── SECURITY.md                 # Private vulnerability reporting policy
└── vercel.json                 # Edge build, SPA rewrites, security + cache headers
```

## 🚀 Quick Start

### Local (Node dev server)

```bash
npm ci --no-audit --no-fund
npm start                    # http://localhost:3000
CI=true npm test             # Jest unit tests
npm run build                # Production bundle to /build
```

### Local (Docker)

```bash
docker compose up --build    # → http://localhost:8080
# or
docker build -t cloud-native-react-pipeline:ci .
docker run -p 8080:8080 cloud-native-react-pipeline:ci
```

### Pull the Prebuilt Image from GHCR

```bash
docker pull ghcr.io/ongunakaycom/cloud-native-react-pipeline:latest
docker run -p 8080:8080 ghcr.io/ongunakaycom/cloud-native-react-pipeline:latest
# → http://localhost:8080
```

## 🧪 Testing & Scanning

```bash
CI=true npm test             # Jest unit tests (watchAll=false)
npm audit --audit-level=high # Dependency vulnerability audit
```

Trivy container scans run in both CI workflows (`CRITICAL,HIGH`, `ignore-unfixed: true`), with SARIF results uploaded to the GitHub Security tab on the PR CI pipeline.

## 📄 License

MIT — see [LICENSE](./LICENSE).

---

**Ongun Akay** — Senior Cloud & DevOps Engineer  
🌐 [ongunakay.com](https://ongunakay.com) · 💼 [LinkedIn](https://linkedin.com/in/ongunakay) · 🧑‍💻 [GitHub](https://github.com/ongunakaycom) · 📧 info@ongunakay.com
