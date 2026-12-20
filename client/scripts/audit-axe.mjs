// Accessibility audit (step 11a): opens every screen and state of the app in a real browser and checks it
// with axe-core against WCAG 2.1 A and AA, on a phone (390 px) and a computer (1440 px).
// Usage: start the server and `npm run preview`, then: npm run audit [-- result.json]
// It uses the demo account (npm run db:seed-demo in server/) and a temporary empty account, deleted at the end.
import { writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { chromium } from 'playwright-core'

const BASE_URL = process.env.AUDIT_URL ?? 'http://localhost:4173'
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const SCREENS = { phone: { width: 390, height: 844 }, computer: { width: 1440, height: 900 } }
const DEMO = { email: 'demo@example.com', password: 'demo1234' }

async function api(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${BASE_URL}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
  return response.status === 204 ? null : response.json()
}

const results = []
const browser = await chromium.launch({ channel: 'msedge' })

// Runs a list of states, in order, in one browser tab. A state: [name, path, action before the check].
async function checkStates(screen, token, states) {
  // reducedMotion: axe must not measure the contrast in the middle of an animation
  const context = await browser.newContext({ viewport: SCREENS[screen], reducedMotion: 'reduce', locale: 'pl-PL' })
  if (token) await context.addInitScript((value) => localStorage.setItem('sbs_token', value), token)
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  for (const [name, path, action] of states) {
    try {
      await page.goto(BASE_URL + path, { waitUntil: 'networkidle' })
      await page.locator('h1, h2').first().waitFor()
      const cleanUp = await action?.(page)
      const { violations, incomplete } = await new AxeBuilder({ page }).withTags([...WCAG_TAGS, 'best-practice']).analyze()
      const simplify = (rule) => ({
        id: rule.id,
        impact: rule.impact,
        wcag: rule.tags.some((tag) => WCAG_TAGS.includes(tag)),
        help: rule.help,
        nodes: rule.nodes.map((node) => ({ target: node.target.join(' '), summary: node.failureSummary })),
      })
      results.push({ name, screen, violations: violations.map(simplify), incomplete: incomplete.map(simplify) })
      if (typeof cleanUp === 'function') await cleanUp()
    } catch (error) {
      results.push({ name, screen, error: error.message.split('\n')[0] })
    }
  }
  await context.close()
}

const onBothScreens = (token, states) =>
  Promise.all(Object.keys(SCREENS).map((screen) => checkStates(screen, token, states)))

// Splits a list into parts checked at the same time in separate tabs, so the audit takes less time.
const split = (list, parts) => Array.from({ length: parts }, (_, part) => list.filter((_, index) => index % parts === part))

const { token: demoToken } = await api('/auth/login', { method: 'POST', body: DEMO })
const { habits } = await api('/habits', { token: demoToken })
const woda = habits.find((habit) => habit.name === 'Woda').id

const tempAccount = { email: `audit-${Date.now()}@example.com`, password: 'audit-1234' }
const { token: tempToken } = await api('/auth/register', { method: 'POST', body: tempAccount })

const click = (selector) => (page) => page.locator(selector).first().click()

const PUBLIC_STATES = [
  ['login', '/login'],
  ['login: wrong password', '/login', async (page) => {
    await page.fill('input[type=email]', DEMO.email)
    await page.fill('input[type=password]', 'wrong-password')
    await page.click('button[type=submit]')
    await page.locator('[role=alert]').waitFor()
  }],
  ['register', '/register'],
  ['not found', '/no-such-page'],
]

const DEMO_STATES = [
  ['today', '/'],
  ['today: value form', '/', click('button[aria-label="Woda: wpisz wartość"]')],
  // The options exist only for numeric weekly habits and the demo has none, so here "Woda" pretends to be one.
  ['today: options window', '/', async (page) => {
    await page.route('**/api/habits/today**', async (route) => {
      const response = await route.fetch()
      const body = await response.json()
      body.habits.find((habit) => habit.id === woda).skips = { used: 0, allowed: 2 }
      await route.fulfill({ response, json: body })
    })
    await page.reload()
    await page.locator('button[aria-label="Woda: więcej opcji"]').click()
    return () => page.unroute('**/api/habits/today**')
  }],
  ['history: week', '/history'],
  ['history: month', '/history?view=month'],
  ['habits', '/habits'],
  ['habit form: new', '/habits/new'],
  ['habit form: template', '/habits/new', click('.chip')],
  ['habit form: errors', '/habits/new', click('button[type=submit]')],
  ['habit form: edit', `/habits/${woda}/edit`],
  ['habit details', `/habits/${woda}`],
  ['stats: 30 days', '/stats'],
  ['stats: 7 days', '/stats?days=7'],
  ['stats: all', '/stats?days=all'],
  ['weekday', '/stats/weekday/1?days=all'],
  ['jar', '/jar'],
  ['today: month of every habit', '/', async (page) => {
    await page.getByText('Miesiąc', { exact: true }).click()
    await page.locator('.month-cards').waitFor()
  }],
  ['today: penalty calendar', '/', click('.jar__why')],
  ['today: penalty calendar, one day', '/', async (page) => {
    await page.locator('.jar__why').click()
    await page.locator('.penalty-day--due').last().click()
  }],
  ['profile', '/profile'],
  ['profile: delete account', '/profile', click('button.button--danger')],
  ['offline message', '/habits', async (page) => {
    await page.route('**/api/habits**', (route) => route.abort())
    await page.reload()
    await page.getByText('Brak połączenia').waitFor()
    return () => page.unroute('**/api/habits**')
  }],
]

const EMPTY_STATES = ['/', '/history', '/habits', '/stats', '/jar', '/profile'].map((path) => [
  `new user: ${path}`,
  path,
])

// These states change the demo data, so they run one after another and put everything back.
const UNDO_STATE = [
  ['today: undo message', '/', async (page) => {
    await page.locator('button.habit-tile__check[aria-label^="Bez słodyczy:"]').click()
    await page.locator('.toast').waitFor()
    return async () => {
      await page.locator('.toast__action').click()
      await page.waitForLoadState('networkidle')
    }
  }],
]
const HIDDEN_JAR_STATES = [['today: hidden jar', '/'], ['jar: hidden', '/jar'], ['jar: hidden, penalty calendar', '/jar', click('.jar__why')]]

try {
  await Promise.all([
    onBothScreens(null, PUBLIC_STATES),
    ...split(DEMO_STATES, 3).map((states) => onBothScreens(demoToken, states)),
    onBothScreens(tempToken, EMPTY_STATES),
  ])
  for (const screen of Object.keys(SCREENS)) await checkStates(screen, demoToken, UNDO_STATE)
  await api('/auth/me', { method: 'PATCH', token: demoToken, body: { jarHidden: true } })
  await onBothScreens(demoToken, HIDDEN_JAR_STATES)
} finally {
  await api('/auth/me', { method: 'PATCH', token: demoToken, body: { jarHidden: false } })
  await api('/auth/me', { method: 'DELETE', token: tempToken, body: { password: tempAccount.password } })
  await browser.close()
}

// Summary: one line per broken rule, with the screens where it appears.
function printRules(title, kind, filter) {
  const rules = new Map()
  for (const result of results) {
    for (const rule of result[kind] ?? []) {
      if (!filter(rule)) continue
      const entry = rules.get(rule.id) ?? { ...rule, count: 0, places: new Set(), examples: new Set() }
      entry.count += rule.nodes.length
      entry.places.add(`${result.name} (${result.screen})`)
      rule.nodes.forEach((node) => entry.examples.add(node.target))
      rules.set(rule.id, entry)
    }
  }
  console.log(`\n${title}: ${rules.size} rules`)
  for (const rule of rules.values()) {
    console.log(`- ${rule.id} [${rule.impact}] ${rule.help}: ${rule.count} elements`)
    console.log(`    where: ${[...rule.places].join(', ')}`)
    console.log(`    e.g.: ${[...rule.examples].slice(0, 4).join(' | ')}`)
  }
}

const failed = results.filter((result) => result.error)
console.log(`Checked ${results.length - failed.length} of ${results.length} states (${WCAG_TAGS.join(', ')})`)
failed.forEach((result) => console.log(`NOT CHECKED: ${result.name} (${result.screen}): ${result.error}`))
printRules('WCAG violations', 'violations', (rule) => rule.wcag)
printRules('Best-practice violations (not WCAG)', 'violations', (rule) => !rule.wcag)
printRules('To check by hand', 'incomplete', () => true)

if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(results, null, 2))
// A non-zero exit code when something is wrong, like in a test runner.
if (failed.length > 0 || results.some((result) => result.violations?.some((rule) => rule.wcag))) process.exitCode = 1
