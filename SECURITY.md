# Security Policy

## Supported Versions

Security fixes are applied to the latest released version on the `main` branch.
Older versions are not actively maintained.

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |
| < 0.1   | :x:                |

## Reporting a Vulnerability

Please do **not** report security vulnerabilities through public GitHub issues,
discussions, or pull requests. Public disclosure puts users at risk.

Instead, use **GitHub Private Vulnerability Reporting**:

1. Go to the repository's [Security Advisories page](https://github.com/ongunakaycom/cloud-native-react-pipeline/security/advisories/new).
2. Click **Report a vulnerability**.
3. Provide a description, affected version/commit, reproduction steps, and any
   relevant logs or proof-of-concept details.

This channel keeps the report private between you and the maintainers.

### What to Expect

- **Acknowledgement:** within 3 business days.
- **Assessment:** an initial severity assessment within 7 business days.
- **Updates:** progress updates as the issue is triaged, fixed, and disclosed.
- **Credit:** reporters are credited in the advisory unless they request
  anonymity.

Please give maintainers a reasonable opportunity to release a fix before any
public disclosure.

## Scope

This policy covers the React application, Docker image, nginx configuration,
and GitHub Actions workflows in this repository. Vulnerabilities in third-party
dependencies should also be reported upstream where appropriate.

## Security Best Practices for Contributors

- Never commit secrets, tokens, SSH keys, or `.env` files.
- Keep dependencies up to date (Dependabot is enabled).
- Ensure `npm audit`, the CI pipeline, and the Trivy container scan pass before
  merging.
