import { estimateMonthlyCost, validateInput, formatUsd } from './pricing.js';
import { PRICING } from './pricing-data.js';
import { toQueryString, fromQueryString } from './url-state.js';

const form = document.getElementById('estimator');
const errorList = document.getElementById('errors');
const copyButton = document.getElementById('copy-link');
const fields = Object.fromEntries(
  [...document.querySelectorAll('[data-field]')].map((el) => [el.dataset.field, el]),
);

function readInput() {
  const data = new FormData(form);
  return {
    requestsPerMonth: Number(data.get('requestsPerMonth')),
    avgDurationMs: Number(data.get('avgDurationMs')),
    memoryMb: Number(data.get('memoryMb')),
    ephemeralStorageMb: Number(data.get('ephemeralStorageMb')),
    architecture: data.get('architecture'),
    includeFreeTier: data.get('includeFreeTier') === 'on',
  };
}

function applyInput(input) {
  for (const [name, value] of Object.entries(input)) {
    const control = form.elements.namedItem(name);
    if (!control) continue;
    if (control.type === 'checkbox') control.checked = Boolean(value);
    else control.value = String(value);
  }
}

function syncUrl(input) {
  const query = toQueryString(input);
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

const formatCount = (n) => Math.round(n).toLocaleString('en-US');

function showErrors(errors) {
  errorList.replaceChildren(
    ...errors.map((message) => {
      const li = document.createElement('li');
      li.textContent = message;
      return li;
    }),
  );
  errorList.hidden = errors.length === 0;
}

function render() {
  const input = readInput();
  const errors = validateInput(input);
  showErrors(errors);

  if (errors.length > 0) {
    Object.values(fields).forEach((el) => (el.textContent = '–'));
    return;
  }

  syncUrl(input);
  const result = estimateMonthlyCost(input);
  fields.requestCost.textContent = formatUsd(result.requestCost);
  fields.computeCost.textContent = formatUsd(result.computeCost);
  fields.storageCost.textContent = formatUsd(result.storageCost);
  fields.storageGbSeconds.textContent = formatCount(result.storageGbSeconds);
  fields.totalCost.textContent = formatUsd(result.totalCost);
  fields.billableRequests.textContent = formatCount(result.billableRequests);
  fields.billableGbSeconds.textContent = formatCount(result.billableGbSeconds);
}

document.getElementById('rates-note').textContent =
  `Rates: ${PRICING.region}, last reviewed ${PRICING.lastReviewed}. ` +
  'Estimates exclude data transfer, provisioned concurrency and other AWS services.';

const build = document.querySelector('meta[name="build"]')?.content ?? 'dev';
document.getElementById('build-info').textContent = `Build ${build}`;

copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    copyButton.textContent = 'Link copied';
  } catch {
    copyButton.textContent = 'Copy failed';
  }
  setTimeout(() => (copyButton.textContent = 'Copy link'), 2000);
});

applyInput(fromQueryString(location.search));
form.addEventListener('input', render);
render();
