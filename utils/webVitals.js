/**
 * Measures real Core Web Vitals and navigation timing for a page,
 * using nothing but native browser APIs (PerformanceObserver,
 * Navigation Timing, Paint Timing) — no external library needed.
 *
 * LCP and CLS observers must be registered *before* the page navigates
 * (via page.addInitScript), since they capture events that happen
 * during the initial page load itself. Call setupVitalsCollection()
 * before page.goto(), then collectVitals() after the page has settled.
 */

/**
 * Injects the PerformanceObserver setup into every new document on
 * this page, so it's active from the very first paint — must be
 * called before navigating.
 */
async function setupVitalsCollection(page) {
  await page.addInitScript(() => {
    window.__vitals = { lcp: null, cls: 0, longTasks: [] };

    // Largest Contentful Paint — keeps updating to the latest/largest
    // candidate until the page's first user interaction or it settles.
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) window.__vitals.lcp = last.renderTime || last.loadTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // Not supported in this browser — leave lcp as null.
    }

    // Cumulative Layout Shift — sums up all unexpected layout shifts
    // that weren't triggered by recent user input.
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__vitals.cls += entry.value;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {
      // Not supported in this browser.
    }

    // Long Tasks — anything blocking the main thread for 50ms+, a
    // strong contributor to poor interactivity (related to INP).
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__vitals.longTasks.push(entry.duration);
        }
      }).observe({ type: 'longtask', buffered: true });
    } catch {
      // Not supported in this browser.
    }
  });
}

/**
 * Reads back everything collected so far, plus standard Navigation
 * Timing and Paint Timing metrics. Call this after the page has
 * loaded and settled (e.g. after `waitUntil: 'load'` and a brief
 * pause for any async layout shifts to register).
 */
async function collectVitals(page) {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paintEntries = performance.getEntriesByType('paint');
    const fcp = paintEntries.find((e) => e.name === 'first-contentful-paint');

    return {
      ttfb: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
      domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadComplete: nav ? Math.round(nav.loadEventEnd) : null,
      firstContentfulPaint: fcp ? Math.round(fcp.startTime) : null,
      largestContentfulPaint: window.__vitals?.lcp ? Math.round(window.__vitals.lcp) : null,
      cumulativeLayoutShift: window.__vitals ? Number(window.__vitals.cls.toFixed(4)) : null,
      longTaskCount: window.__vitals?.longTasks.length ?? 0,
      totalLongTaskTime: window.__vitals
        ? Math.round(window.__vitals.longTasks.reduce((sum, d) => sum + d, 0))
        : 0,
    };
  });
}

module.exports = { setupVitalsCollection, collectVitals };
