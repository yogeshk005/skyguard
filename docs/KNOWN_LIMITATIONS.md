# Known limitations

- Authentication is a first local implementation: no password recovery, verification, token revocation or rate limiting. Development uses a random process-only JWT secret when none is configured, so sessions expire on restart. `APP_ENV=production` refuses startup until production storage and deployment controls are implemented.
- Existing pre-authentication projects have no owner and are not visible to newly registered accounts.
- SQLite remains the local default. PostgreSQL is available through `DATABASE_URL`, but there is no versioned migration framework yet; the one-time SQLite-to-PostgreSQL copy script is not a substitute for ongoing schema migrations.
- Ruff and mypy provide Python lint/type checks. Fixed ESLint core rules run only when local ESLint exists; project configs/plugins are deliberately not loaded. TypeScript diagnostics require `tsconfig.json` and local TypeScript; JSX/TSX syntax requires local esbuild; Java syntax requires a JDK. Dependency-aware Java builds, React hook/component semantics, Next builds and other project build execution are not automatic.
- Source context is synchronized to the configured API by default (up to 5,000 text files/25 MB); credential redaction is heuristic and cannot guarantee secret removal. `.env` files are checked locally but never uploaded. Use a trusted API or `--no-context-upload`.
- `.gitignore` matching is basic. Static logic errors cannot be reliably found without relevant tests or runtime signals; no analyzer covers every language feature or bug.
- Runtime capture is opt-in Python logging/FastAPI middleware or Node/Express helper. Applications must install/configure it; other languages and non-HTTP unlogged failures are not captured. Anomaly detection and a separate runtime dashboard are absent.
- Assistant explanations and unified-diff suggestions require a reachable Gemini or Ollama provider. Generated code is advisory; the dashboard does not apply or roll back patches. Results depend on the model and bounded, lexical source-context retrieval.
- Analytics, notification system, scan detail UI, Docker, PostgreSQL, CI/CD and full automated E2E remain unimplemented.
