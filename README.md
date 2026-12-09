# Lambda Cost Estimator

A small, dependency-free web app that estimates the monthly on-demand cost of an
AWS Lambda function from three inputs: requests per month, average duration and
configured memory.

Everything runs in the browser. There is no backend and no AWS account is needed.

## How the estimate works

AWS Lambda on-demand pricing has two parts:

| Component | How it is billed                                                       |
| --------- | ---------------------------------------------------------------------- |
| Requests  | A flat rate per million invocations                                    |
| Compute   | GB-seconds: billed duration (rounded up to 1 ms) × configured memory  |

```
compute GB-s  = requests × ceil(duration ms) / 1000 × memory (GB)
monthly cost  = requests / 1,000,000 × request rate
              + compute GB-s × GB-second rate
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

## Project structure

```
src/
  index.html        page markup
  styles.css        styling (light and dark themes)
  app.js            form handling and rendering
  pricing.js        pure calculation and validation logic
  pricing-data.js   published AWS rates
tests/
  pricing.test.js   unit tests (node:test)
scripts/
  serve.mjs         tiny static server for local development
```

## Limitations

- Single region (`us-east-1`) rates.
- Does not include the AWS Free Tier, data transfer, provisioned concurrency or
  costs from other services the function calls.
- Uses a single average duration rather than a distribution of durations.
