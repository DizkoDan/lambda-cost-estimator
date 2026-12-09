# Lambda Cost Estimator

A small, dependency-free web app that estimates the monthly on-demand cost of an
AWS Lambda function from its request volume, average duration, configured memory
CPU architecture (x86_64 or arm64/Graviton) and ephemeral storage size.

Everything runs in the browser. There is no backend and no AWS account is needed.

Inputs are kept in the page URL, so any estimate can be bookmarked or shared with
**Copy link**, for example:

```
/?requests=2500000&duration=250&memory=1024&storage=2048&arch=arm64&free=1
```

| Parameter  | Input                                 |
| ---------- | ------------------------------------- |
| `requests` | Requests per month                    |
| `duration` | Average duration in milliseconds      |
| `memory`   | Configured memory in MB (128–10240)   |
| `storage`  | Ephemeral storage in MB (512–10240)   |
| `arch`     | `x86_64` or `arm64`                   |
| `free`     | `1` to apply the monthly free tier    |

## How the estimate works

AWS Lambda on-demand pricing has two parts:

| Component | How it is billed                                                       |
| --------- | ---------------------------------------------------------------------- |
| Requests  | A flat rate per million invocations                                    |
| Compute   | GB-seconds: billed duration (rounded up to 1 ms) × configured memory  |
| Storage   | GB-seconds of ephemeral storage (`/tmp`) configured above 512 MB       |

When **Apply monthly free tier** is ticked, the AWS Free Tier allowance of
1,000,000 requests and 400,000 GB-seconds per month is deducted before pricing.
The allowance is shared by every function in an account, so the estimate assumes
this function is the only one using it.

The free tier does not apply to ephemeral storage.

The GB-second rate depends on architecture: arm64 (Graviton) is roughly 20%
cheaper than x86_64. The request rate is the same for both.

```
compute GB-s   = requests × ceil(duration ms) / 1000 × memory MB / 1024
storage GB-s   = requests × ceil(duration ms) / 1000 × (storage MB − 512) / 1024
billable reqs  = max(0, requests − free requests)
billable GB-s  = max(0, compute GB-s − free GB-s)
monthly cost   = billable reqs / 1,000,000 × request rate
               + billable GB-s × GB-second rate[architecture]
               + storage GB-s × storage rate
```

Rates are for `us-east-1` and live in [`src/pricing-data.js`](src/pricing-data.js).
See the [AWS Lambda pricing page](https://aws.amazon.com/lambda/pricing/) for the
current published figures.

## Getting started

Requirements: Node.js 22 or newer. There is nothing to install.

```bash
git clone <this repo>
cd lambda-cost-estimator
npm test      # run the unit tests
npm start     # open http://localhost:8080
```

### Scripts

| Command                 | What it does                                                  |
| ----------------------- | ------------------------------------------------------------- |
| `npm start`             | Serve `src/` locally on port 8080 (set `PORT` to change)      |
| `npm run check`         | Syntax-check all JS and verify assets referenced by the page  |
| `npm test`              | Run unit tests with Node's built-in test runner               |
| `npm run test:coverage` | Run tests and fail if line coverage of `src/` logic is < 90%  |
| `npm run build`         | Copy `src/` to `dist/` and stamp the version and commit       |
| `npm run preview`       | Serve the built `dist/` folder                                |

## CI/CD

The [GitHub Actions workflow](.github/workflows/ci.yml) runs on every push to
`main` and on every pull request:

```
 ┌──────────────┐    ┌─────────┐    ┌─────────────────────────┐
 │ Check & test │ ─▶ │  Build  │ ┬▶ │ Deploy preview (PRs)    │
 └──────────────┘    └─────────┘ │  └─────────────────────────┘
                                 │  ┌─────────────────────────┐
                                 └▶ │ Deploy to production    │
                                    │ (pushes to main)        │
                                    └─────────────────────────┘
```

1. **Check & test** runs `npm run check` and the coverage-gated test suite.
2. **Build** produces `dist/` and uploads it as a workflow artifact, so the exact
   files that were tested and built are the ones deployed.
3. **Deploy preview** runs for pull requests. It publishes the artifact as a
   Netlify draft deploy at a stable `pr-<number>` alias, so each PR keeps the
   same preview URL as it is updated. The URL appears in the job summary and on
   the PR's `preview` environment. PRs from forks are skipped because GitHub
   does not expose secrets to them.
4. **Deploy to production** runs for pushes to `main` and publishes the artifact
   as the live site, reporting the URL on the `production` environment.

Runs for the same branch or PR cancel each other, so only the latest commit is
deployed.

### Deployment setup

The site is deployed by the workflow, not by Netlify's own build system.

1. In Netlify, create a new site without connecting a Git repository (for example
   **Add new project → Deploy manually**, or `npx netlify-cli sites:create`).
   If you do connect the repository, turn off Netlify builds for it so the site
   isn't built twice.
2. Copy the site's **Project ID** from *Project configuration → General*.
3. Create a personal access token under *User settings → Applications*.
4. In the GitHub repository, add two Actions secrets under
   *Settings → Secrets and variables → Actions*:

   | Secret               | Value                       |
   | -------------------- | --------------------------- |
   | `NETLIFY_AUTH_TOKEN` | the personal access token   |
   | `NETLIFY_SITE_ID`    | the site's Project ID       |

Security headers (CSP, frame and sniffing protection) are set in
[`src/_headers`](src/_headers) and ship with every deploy.

## Project structure

```
src/
  index.html        page markup
  styles.css        styling (light and dark themes)
  app.js            form handling and rendering
  pricing.js        pure calculation and validation logic
  pricing-data.js   published AWS rates
  url-state.js      query-string serialisation for shareable links
  _headers          Netlify response headers
tests/
  pricing.test.js   calculation tests (node:test)
  url-state.test.js shareable-link tests
scripts/
  build.mjs         builds dist/ with version and commit metadata
  check.mjs         dependency-free static checks
  serve.mjs         tiny static server for local development
.github/workflows/
  ci.yml            check → build → deploy pipeline
```

## Limitations

- Single region (`us-east-1`) rates.
- Does not include data transfer, provisioned concurrency, tiered volume
  discounts above 6 billion GB-seconds, or costs from other services the
  function calls.
- Uses a single average duration rather than a distribution of durations.
