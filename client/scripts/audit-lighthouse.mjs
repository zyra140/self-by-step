// Performance audit (step 11a): Lighthouse on the built app, for a phone (simulated slow 4G and CPU) and a computer.
// Usage: npm run build, start the server and `npm run preview`, then: npm run audit:lighthouse [-- result.json]
// The runs go one after another, because parallel runs would slow each other down and spoil the results.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import lighthouse, { desktopConfig } from 'lighthouse'
import { chromium } from 'playwright-core'

const BASE_URL = process.env.AUDIT_URL ?? 'http://localhost:4173'
const PORT = 9333
const PAGES = { login: '/login', today: '/', stats: '/stats' }

const response = await fetch(`${BASE_URL}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'demo@example.com', password: 'demo1234' }),
})
const { token } = await response.json()

// Lighthouse opens its own tab in this browser; the shared profile keeps the user logged in (localStorage).
const profile = mkdtempSync(join(tmpdir(), 'sbs-lighthouse-'))
const browser = await chromium.launchPersistentContext(profile, {
  channel: 'msedge',
  args: [`--remote-debugging-port=${PORT}`],
})
const results = []
try {
  const page = await browser.newPage()
  await page.goto(`${BASE_URL}/login`)
  for (const [name, path] of Object.entries(PAGES)) {
    // the login page redirects logged-in users, so it is measured without the token
    await page.evaluate((value) => (value ? localStorage.setItem('sbs_token', value) : localStorage.clear()), name === 'login' ? null : token)
    for (const device of ['phone', 'computer']) {
      const { lhr } = await lighthouse(
        BASE_URL + path,
        { port: PORT, disableStorageReset: true, logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices'] },
        device === 'computer' ? desktopConfig : undefined,
      )
      results.push({
        page: name,
        device,
        finalUrl: lhr.finalDisplayedUrl,
        ...Object.fromEntries(Object.values(lhr.categories).map((category) => [category.id, Math.round(category.score * 100)])),
        FCP: lhr.audits['first-contentful-paint'].displayValue,
        LCP: lhr.audits['largest-contentful-paint'].displayValue,
        TBT: lhr.audits['total-blocking-time'].displayValue,
        CLS: lhr.audits['cumulative-layout-shift'].displayValue,
        problems: Object.values(lhr.audits)
          .filter((audit) => audit.score !== null && audit.score < 0.9)
          .map((audit) => `${audit.id}${audit.displayValue ? ` (${audit.displayValue})` : ''}`),
      })
    }
  }
} finally {
  await browser.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}

console.table(results, ['page', 'device', 'performance', 'accessibility', 'best-practices', 'FCP', 'LCP', 'TBT', 'CLS'])
results.forEach((row) => console.log(`${row.page} / ${row.device} (${row.finalUrl}): ${row.problems.join(', ') || 'no problems'}`))
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(results, null, 2))
