// Optional local QA. Set PLAYWRIGHT_MODULE_PATH to a playwright-core module path.
// This script captures no screenshots and uses a disposable browser context.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright-core')
const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' })
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } })
  await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort())
  const page = await context.newPage()
  const errors = []
  const apiRequests = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url()) })
  await page.goto('http://127.0.0.1:3000/')
  await page.getByRole('heading', { name: /Keep plans, decisions, and agent proof/i }).waitFor()
  await page.getByRole('link', { name: 'Workspaces', exact: true }).click()
  await page.getByRole('heading', { name: 'Your Workspaces', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Open project: Northstar Launch · Marketing Website', exact: true }).click()
  await page.getByRole('region', { name: 'Project overview', exact: true }).waitFor({ timeout: 10000 }).catch(async error => {
    console.log(JSON.stringify({ errors, text: (await page.locator('body').innerText()).slice(0, 4000) }))
    throw error
  })
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const name of ['Overview', 'Plan', 'Knowledge', 'Activity', 'Review', 'Utilities']) {
      await page.locator('.workspace-sidebar').getByRole('button', { name: new RegExp(name) }).click()
      await page.waitForTimeout(60)
      assert.ok(await page.locator('.tab-pane:visible').count() > 0, `${name} renders at ${width}`)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
      assert.equal(overflow, false, `${name} has no page overflow at ${width}`)
    }
  }
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.getByRole('button', { name: 'Back to all workspaces', exact: true }).click()
  await page.getByRole('button', { name: 'Create project', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Create project', exact: true })
  await dialog.getByLabel('Project name').fill('Portfolio browser check')
  await dialog.getByRole('button', { name: 'Create project', exact: true }).click()
  await page.getByRole('region', { name: 'Project overview', exact: true }).waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Portfolio browser check', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Explore sign-in', exact: true }).click()
  await page.getByRole('heading', { name: 'Sign in to MyLog', exact: true }).waitFor()
  await page.getByLabel('Email', { exact: true }).fill('fictional@example.com')
  await page.getByLabel('Password', { exact: true }).fill('fictional-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Portfolio browser check', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Reset experience', exact: true }).click()
  await page.getByRole('dialog', { name: 'Reset this interactive frontend demo?' }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  assert.deepEqual(apiRequests, [])
  console.log('Passed: six sections at two widths, create/reload, simulated sign-in, keyboard dialog dismissal, no API network traffic or JavaScript errors.')
  await context.close()
} finally { await browser.close() }
