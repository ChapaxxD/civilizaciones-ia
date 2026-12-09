# Security Policy

## Supported versions

Security reports are currently accepted for the latest code on the default branch. Civitas Lab is an experimental project and does not currently publish a formal long-term support schedule.

## Reporting a vulnerability

Please do not disclose suspected vulnerabilities in a public issue or pull request.

If GitHub's private vulnerability reporting is enabled for this repository, use **Report a vulnerability** in the repository's Security tab. Otherwise, contact the maintainer privately through the GitHub profile or repository contact channel.

When reporting, include:
- A clear description and potential impact.
- Steps to reproduce, including the affected file or endpoint where possible.
- Any proof-of-concept that can be shared safely.

Do not include real API keys, access PINs, personal data, or other secrets in the report. If a credential may have been exposed, revoke or rotate it immediately.

## Scope and known limitations

The real-AI mode makes requests to external model providers and may incur usage costs. The shared access PIN and per-IP rate limiting are basic abuse controls; they should not be treated as strong user authentication or as a complete cost-control system. Do not deploy the real-AI mode for unrestricted public use without additional authentication, global quotas, monitoring, and budget limits.

The project stores browser saves locally. Treat imported JSON saves as untrusted input and do not use files from unknown sources in a sensitive environment.
