# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

A static, browser-only estimator for the monthly cost of an AWS Lambda function.
No backend, no AWS credentials, no runtime dependencies.

- `src/pricing-data.js` holds the published AWS rates (single source of truth for numbers).
- `src/pricing.js` holds pure calculation and validation logic. No DOM access here.
- `src/url-state.js` maps input to/from query parameters. Pure, no DOM access.
- `src/app.js` wires the form to the calculator. No pricing math here. It is the
  only module allowed to touch the DOM, and is excluded from coverage.
- `tests/` uses Node's built-in test runner (`node:test`).

## Domain rules
- AWS bills memory and storage in binary units. Convert MB to GB by dividing by 1024,
  never 1000 (e.g. 512 MB = 0.5 GB, 128 MB = 0.125 GB).
- Check expected values in tests against AWS's published pricing examples,
  not against the code's own output.

## Commands

```bash
npm run check          # syntax + asset reference checks
npm test               # unit tests
npm run test:coverage  # tests with the 90% line-coverage gate used in CI
npm run build          # build dist/
npm start              # serve src/ at http://localhost:8080
```

Run `npm run check && npm run test:coverage && npm run build` before committing;
this is exactly what CI runs.

## CI/CD

- Workflow: `.github/workflows/ci.yml` with jobs `test` → `build` → `preview` (PRs) or
  `deploy` (pushes to `main`).
- Only the `deploy` job may pass `--prod`. Previews use `--alias=pr-<number>`.
- Deploys use the Netlify CLI with `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` secrets.
  Never print or echo these values.
- Deploy only the `dist/` artifact produced by the `build` job; don't rebuild in `deploy`.
- Never interpolate `${{ github.event.* }}` text (commit messages, PR titles) directly into
  `run:` scripts. Pass it through `env:` to avoid script injection.
- `index.html` must keep `<meta name="build" content="dev">`; the build script replaces it.

## Conventions

- Keep the project dependency-free. Use Node built-ins (`node:test`, `node:fs`, etc.)
  instead of adding packages. Ask before introducing any dependency.
- ES modules everywhere (`"type": "module"`). Browser code must run unbundled.
- Every change to a pure module in `src/` needs matching tests in `tests/<module>.test.js`.
- Adding a new input means updating: `validateInput`, `estimateMonthlyCost`, the form in
  `index.html`, `readInput` in `app.js`, `PARAM_NAMES` in `url-state.js`, and the README
  parameter table.
- Rates live only in `src/pricing-data.js`. Never hard-code a price elsewhere.
- When rates change, update `lastReviewed` in `src/pricing-data.js`.
- Prefer small, focused commits with imperative subject lines (e.g. "Add arm64 pricing").
