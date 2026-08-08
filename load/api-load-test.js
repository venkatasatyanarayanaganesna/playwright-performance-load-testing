import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * k6 load test against a public REST API (JSONPlaceholder — same
 * key-free API used in the earlier e-commerce framework's API tests).
 *
 * This is a genuinely different tool from Playwright: Playwright drives
 * real browsers to test *functional correctness*; k6 sends raw HTTP
 * requests at scale to test *how the system behaves under load* —
 * response time percentiles, error rates, and throughput as concurrent
 * users increase. Both skills are commonly asked about separately in
 * SDET interviews.
 *
 * Run with:
 *   k6 run load/api-load-test.js -e SCENARIO=smoke
 *   k6 run load/api-load-test.js -e SCENARIO=stress
 *
 * (Requires k6 installed separately — https://k6.io/docs/get-started/installation/
 * — it's not an npm package, it's a standalone Go-based binary.)
 */

const BASE_URL = 'https://jsonplaceholder.typicode.com';

// Custom metrics on top of k6's built-ins, so the summary output shows
// exactly what we care about, not just generic request duration.
const errorRate = new Rate('errors');
const getPostDuration = new Trend('get_post_duration');

const SCENARIO = __ENV.SCENARIO || 'smoke';

const scenarios = {
  // Smoke: a handful of virtual users, just confirming the API holds
  // up under light, realistic traffic — this is what you'd run in CI
  // on every merge, fast and cheap.
  smoke: {
    executor: 'constant-vus',
    vus: 5,
    duration: '15s',
  },
  // Stress: ramps up to a much higher concurrent load to find where
  // response times start degrading or errors start appearing — this
  // is what you'd run before a big launch or traffic event, not on
  // every commit.
  stress: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '10s', target: 20 },
      { duration: '20s', target: 50 },
      { duration: '10s', target: 0 },
    ],
  },
};

export const options = {
  scenarios: { [SCENARIO]: scenarios[SCENARIO] },
  thresholds: {
    // 95% of requests should complete under 800ms — a reasonable API
    // response-time budget for a simple read endpoint.
    http_req_duration: ['p(95)<800'],
    // Fewer than 1% of requests should fail.
    errors: ['rate<0.01'],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}/posts/1`);

  const ok = check(res, {
    'status is 200': (r) => r.status === 200,
    'response has a title field': (r) => JSON.parse(r.body).title !== undefined,
  });

  errorRate.add(!ok);
  getPostDuration.add(res.timings.duration);

  sleep(1); // brief pause between requests per virtual user, more realistic than hammering with zero delay
}
