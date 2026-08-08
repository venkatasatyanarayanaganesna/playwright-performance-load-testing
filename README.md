# Performance & Load Testing

Two complementary kinds of performance testing in one project:

1. **Front-end performance** (`tests/`) — Playwright measures real
   **Core Web Vitals** (LCP, CLS, FCP, TTFB) and long-task blocking
   time on live pages, asserting them against Google's published
   "good" thresholds, with results tracked over time.

2. **Back-end load testing** (`load/`) — a **k6** script that sends
   concurrent virtual users at a real API to measure response time
   percentiles and error rates under load — a different question
   entirely from "does it work," which is what functional tests answer.

## Why this matters for SDET interviews

"Have you done performance testing?" is a common question that most
functional-testing-only candidates can't answer with anything concrete.
This project answers it two ways at once — front-end (does the page
*feel* fast to a user) and back-end (does the API *hold up* under
concurrent load) — which are genuinely different skills interviewers
sometimes probe separately.

## Part 1: Core Web Vitals (Playwright)

### Setup
```bash
npm install
npx playwright install chromium
```

### Usage
```bash
npm test          # run the Core Web Vitals tests
npm run report     # view the HTML report after
```

### What's being measured

| Metric | What it means | Threshold used |
|---|---|---|
| TTFB | Time to First Byte — server response speed | < 800ms |
| FCP | First Contentful Paint — when *something* first appears | < 1800ms |
| LCP | Largest Contentful Paint — when the main content is visible | < 2500ms |
| CLS | Cumulative Layout Shift — visual stability (no jumpy content) | < 0.1 |
| Long tasks | Main-thread blocking time (janky interactions) | flagged, not hard-failed |

These thresholds are Google's own published "good" ranges
(web.dev/vitals), not arbitrary numbers — a defensible standard to cite
if asked why these specific values.

Every run appends its results to `reports/performance-history.json`,
so trends are visible across runs, not just a single pass/fail moment
— the same way real performance monitoring works (you care about a
trend line, not one data point).

## Part 2: Load Testing (k6)

### Setup
k6 is a standalone binary, not an npm package:
- **Windows:** `choco install k6` or download from [k6.io](https://k6.io/docs/get-started/installation/)
- **Mac:** `brew install k6`
- **Linux:** see k6's installation docs

### Usage
```bash
# Smoke: light, steady load — what you'd run in CI on every merge
npm run load:smoke

# Stress: ramps up to 50 concurrent virtual users — what you'd run
# before a launch, not on every commit
npm run load:stress
```

k6 prints a summary at the end showing response time percentiles
(p50/p90/p95), request rate, and whether the defined thresholds
(`p(95)<800ms`, error rate `<1%`) passed or failed.

## How the Web Vitals measurement actually works

Browsers don't hand you LCP/CLS directly — they're computed from raw
`PerformanceObserver` events that fire *during* page load. This means
the observer has to be registered **before** navigation happens, or
early events are missed entirely. `utils/webVitals.js` handles this via
Playwright's `page.addInitScript()`, which injects the observer setup
into every new document on that page — so it's active from the very
first paint, not just from whenever the test script gets around to
checking.

## Project structure

```
performance-load-testing/
├── tests/
│   └── web-vitals.spec.js    # Core Web Vitals tests + thresholds
├── utils/
│   ├── webVitals.js           # PerformanceObserver setup/collection
│   └── perfHistory.js         # Appends results to a running history file
├── load/
│   └── api-load-test.js       # k6 load test (smoke + stress scenarios)
├── reports/
│   └── performance-history.json  # Accumulated metrics (generated)
└── playwright.config.js
```

## Talking points for interviews

- **"What's the difference between load testing and performance
  testing?"** — performance/Web Vitals testing asks "does this page
  feel fast to one user"; load testing asks "does the system hold up
  when many users hit it at once." This project demonstrates both,
  deliberately with different tools suited to each question.
- **"Why register the PerformanceObserver before navigation?"** — LCP
  and CLS are computed from events that fire *during* the page load
  itself; registering after `page.goto()` would miss the early data.
- **"How would you catch a performance regression before it ships?"**
  — the history file + CI integration is the answer: track metrics
  over time and alert when a new run is meaningfully worse than the
  recent baseline, rather than only checking a single hardcoded number.

## Extending this

- Graph `performance-history.json` over time (a small Chart.js page,
  similar pattern to the price-monitor project) to visually spot
  regressions across commits.
- Add a CI step that fails the build if a new run is significantly
  worse than the rolling average of the last N runs, not just a fixed
  threshold.
- Add more k6 scenarios — e.g. a spike test (sudden burst of traffic)
  or a soak test (sustained moderate load for an hour+, to catch memory
  leaks).
