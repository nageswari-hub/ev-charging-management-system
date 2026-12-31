# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `1.x` | Yes |

## Built-in Controls

- Zero third-party npm dependencies (eliminates transitive supply-chain risk)
- Strict HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`)
- Request body size limit (2 MB) and JSON parse guards
- Path-traversal protection on static asset serving
- Input schema & ID-format validation across all module REST APIs

## Reporting a Vulnerability

Please report security issues privately via a GitHub Security Advisory or directly to the repository maintainers rather than opening a public issue.
