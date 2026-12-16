# Contributing to Cloud-Native ReactOps Pipeline

Thank you for considering a contribution! This project follows a hardened DevSecOps supply chain. All changes to `main` must go through a signed pull request and pass every blocking gate before merge.

## How to contribute

1. **Fork** the repository and create a feature branch from `main`.
2. **Make your changes** and keep them focused on a single concern.
3. **Run the local checks** (see below) before opening a pull request:
   - `npm run lint` — must exit clean (ESLint 9 flat config)
   - `CI=true npm test` — all Vitest tests must pass
   - `npm run build` — Vite production build must succeed
   - `npm audit --audit-level=high` — must report `0 vulnerabilities`
4. **Commit with a signed commit**. Commit signing is enforced via repository rulesets:
   ```bash
   git commit -S -m "feat: your change"
   ```
   (Your Git user must have `commit.gpgsign=true` and an SSH signing key configured.)
5. **Open a pull request** against `main` using the [pull request template](.github/PULL_REQUEST_TEMPLATE.md).
6. **Address review comments** and ensure all required status checks pass.

## Branch protection

The `main` branch is protected by Zero-Bypass rulesets:
- Required status checks: CI lint, test, build, Trivy scan, CodeQL, Scorecard
- Required signatures: all commits and tags must be signed
- No force pushes, no deletions, no bypassing

## Dependency updates

Dependabot is enabled (weekly, grouped npm updates). Dependabot-generated pull requests follow the same review and check process as any other PR.

## Security

- Never commit secrets, tokens, SSH keys, or `.env` files.
- Report vulnerabilities through [GitHub Private Vulnerability Reporting](SECURITY.md), never in public issues.
- All GitHub Actions are pinned to 40-character commit SHAs. Do not pin to tags or branches (`@master`, `@main`) in new or modified workflows.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
