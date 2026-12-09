# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

A static, browser-only estimator for the monthly cost of an AWS Lambda function.
No backend, no AWS credentials, no runtime dependencies.

- `src/pricing-data.js` holds the published AWS rates (single source of truth for numbers).
- `src/pricing.js` holds pure calculation and validation logic. No DOM access here.
- `src/app.js` wires the form to the calculator. No pricing math here.
- `tests/` uses Node's built-in test runner (`node:test`).

## Commands

```bash
npm test     # run unit tests
npm start    # serve src/ at http://localhost:8080
```

## Conventions

- Keep the project dependency-free. Use Node built-ins (`node:test`, `node:fs`, etc.)
  instead of adding packages. Ask before introducing any dependency.
- ES modules everywhere (`"type": "module"`). Browser code must run unbundled.
- Every change to `src/pricing.js` needs matching tests in `tests/pricing.test.js`.
- Rates live only in `src/pricing-data.js`. Never hard-code a price elsewhere.
- When rates change, update `lastReviewed` in `src/pricing-data.js`.
- Prefer small, focused commits with imperative subject lines (e.g. "Add arm64 pricing").
