const fs = require('fs');
const path = require('path');

const HISTORY_PATH = path.join(__dirname, '..', 'reports', 'performance-history.json');

/**
 * Appends a new performance measurement to a running history file, so
 * trends over time are visible — not just pass/fail on a single run.
 * This is the pattern that matters in real performance testing: a
 * single measurement is noisy, but a graph of the last 20 runs shows
 * whether a page is getting slower release over release.
 */
function recordMeasurement(pageName, metrics) {
  let history = [];
  if (fs.existsSync(HISTORY_PATH)) {
    try {
      history = JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf-8'));
    } catch {
      history = [];
    }
  }

  history.push({
    page: pageName,
    timestamp: new Date().toISOString(),
    ...metrics,
  });

  fs.mkdirSync(path.dirname(HISTORY_PATH), { recursive: true });
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2), 'utf-8');
}

module.exports = { recordMeasurement, HISTORY_PATH };
