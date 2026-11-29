import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const total = (page: Page) => page.getByTestId('total')
const pick = (page: Page, title: string) => page.getByRole('navigation').getByRole('button', { name: title }).click()
const REQUESTS = ['Market stall', 'New hires', 'Choir concert', 'Harvest fair', 'Open studio', 'Honey jar']

test.beforeEach(({ page }) => page.goto('/'))

test('loads all six requests, with a source in both directions for every AI-read line', async ({ page }) => {
  for (const title of REQUESTS) {
    await pick(page, title)
    await expect(page.locator('.ticket > header p')).toHaveText(title)
    await expect(page.locator('.replay')).toContainText(/replay.*claude-opus-5-5, \d{4}-\d\d-\d\d/)
    const lines = page.locator('.line')
    expect(await lines.count()).toBeGreaterThan(0)
    for (const line of await lines.all()) {
      const id = await line.getAttribute('data-line')
      const head = line.locator('.line-head button')
      await head.click()
      expect(await page.locator('.request [data-on="true"]').count()).toBeGreaterThan(0)
      await head.click()
      await expect(page.locator('.request [data-on="true"]')).toHaveCount(0)
      const marks = page.locator(`.request [data-mark="${id}"], .request [data-mark^="${id}."]`)
      expect(await marks.count()).toBeGreaterThan(0)
      for (const mark of await marks.all()) {
        // A line's box can lie under its own fields' boxes, so it is reached by keyboard.
        await mark.focus()
        await page.keyboard.press('Enter')
        await expect(line).toHaveAttribute('data-on', 'true')
        await page.keyboard.press('Enter')
        await expect(line).toHaveAttribute('data-on', 'false')
      }
    }
  }
})

test('reprices a scope change in under 100 ms without any network request, then resets', async ({ page }) => {
  await expect(total(page)).toHaveText('$274.88')
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  const ms = await page.evaluate(async () => {
    const el = document.querySelector<HTMLInputElement>('#L2-quantity')!
    const read = () => document.querySelector('[data-testid="total"]')!.textContent
    const before = read()
    const start = performance.now()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '5')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    while (read() === before && performance.now() - start < 2000) await new Promise((r) => setTimeout(r))
    return performance.now() - start
  })
  console.log(`reprice: ${ms.toFixed(1)} ms`)
  expect(ms).toBeLessThan(100)
  // 79.90 + 630.00 = 709.90, rush 177.475 -> 177.48
  await expect(total(page)).toHaveText('$887.38')
  await expect(page.locator('[data-line="L2"]')).toContainText('changed by you')
  await page.getByLabel('Rush, 25%').uncheck()
  await expect(total(page)).toHaveText('$709.90')
  await page.getByRole('button', { name: 'Remove L2' }).click()
  await expect(total(page)).toHaveText('$79.90')
  await page.getByLabel('Add to the job').selectOption('artwork')
  await page.getByRole('button', { name: 'Add line' }).click()
  await expect(total(page)).toHaveText('$114.90')
  await expect(page.locator('[data-line="N1"]')).toContainText('no source')
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Reset to the saved run' }).click()
  await expect(total(page)).toHaveText('$274.88')
})

test('shows no total until every question is answered', async ({ page }) => {
  await pick(page, 'Open studio')
  await expect(total(page)).toHaveText('incomplete')
  await expect(page.locator('.price')).toHaveText('no price yet')
  await page.getByRole('button', { name: 'Confirm 5.5x8.5' }).click()
  await expect(total(page)).toHaveText('incomplete')
  await page.locator('#L1-quantity').fill('500')
  await expect(total(page)).toHaveText('$84.00')
  await page.locator('#L1-quantity').fill('24')
  await expect(total(page)).toHaveText('incomplete')
})

test('labels demo data, replays and drawn images', async ({ page }) => {
  await expect(page.locator('.disclaimer')).toContainText('Demo data')
  await expect(page.locator('.disclaimer')).toContainText('cannot read new requests')
  await pick(page, 'Harvest fair')
  await expect(page.locator('.kind')).toHaveText('Sketch (drawn by code)')
  await expect(page.getByAltText(/HARVEST FAIR/)).toBeVisible()
  await pick(page, 'Honey jar')
  await expect(page.locator('.kind')).toHaveText('Photo (rendered image)')
})

test('says why a quote is empty or incomplete', async ({ page }) => {
  await page.locator('#L2-quantity').fill('')
  await expect(total(page)).toHaveText('incomplete')
  await expect(page.locator('.total')).toContainText('1 missing value')
  await expect(page.locator('[data-line="L2"]')).toContainText('Enter a value.')
  await page.getByRole('button', { name: 'Remove L1' }).click()
  await page.getByRole('button', { name: 'Remove L2' }).click()
  await expect(total(page)).toHaveText('$0.00')
  await expect(page.locator('.total')).toContainText('No lines on this job')
})

test('drops an edited value from its source, and drops edits on reset and on switching', async ({ page }) => {
  await expect(page.locator('[data-mark="L1.quantity"]')).toHaveCount(1)
  await page.locator('#L1-quantity').fill('300')
  await expect(page.locator('[data-mark="L1.quantity"]')).toHaveCount(0)
  await page.getByLabel('Rush, 25%').uncheck()
  await expect(page.locator('.totals')).toContainText('changed by you')
  await pick(page, 'Open studio')
  await page.getByRole('button', { name: 'Confirm 5.5x8.5' }).click()
  await expect(page.locator('[data-line="L1"]')).toContainText('answered by you')
  await page.getByRole('button', { name: 'Reset to the saved run' }).click()
  await expect(page.locator('#L1-size')).toHaveValue('')
  await pick(page, 'Market stall')
  await expect(total(page)).toHaveText('$274.88')
})

test('explains a price', async ({ page }) => {
  await page.locator('[data-line="L2"] summary').click()
  await expect(page.locator('[data-line="L2"] dl')).toContainText('$7.500 x 2592/144 sq ft')
  await expect(page.locator('[data-line="L2"] dl')).toContainText('$140.00')
})

test('applies the minimum order and lists notes', async ({ page }) => {
  await pick(page, 'Honey jar')
  for (const name of ['Confirm 2', 'Confirm 2']) await page.getByRole('button', { name }).first().click()
  await expect(page.locator('.totals')).toContainText('Minimum order')
  await expect(total(page)).toHaveText('$30.00')
  await pick(page, 'New hires')
  await page.locator('.notes button').click()
  await expect(page.locator('.request [data-on="true"]').first()).toContainText(/deliver/)
})

test('works by keyboard and announces the total', async ({ page }) => {
  await page.locator('#L2-quantity').focus()
  await page.keyboard.press('ArrowUp')
  await expect(total(page)).toHaveText('$449.88')
  await expect(page.locator('.total')).toHaveAttribute('aria-live', 'polite')
  const head = page.locator('[data-line="L1"] .line-head button')
  await head.focus()
  await page.keyboard.press('Enter')
  await expect(head).toHaveAttribute('aria-pressed', 'true')
})

test('has no serious accessibility problems, with questions open and answered', async ({ page }) => {
  test.setTimeout(90_000)
  const serious = async (state: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    const found = violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
    expect(found.map((v) => `${state} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
  }
  for (const title of REQUESTS) {
    await pick(page, title)
    await serious(`${title}, open`)
    const confirm = page.getByRole('button', { name: /^Confirm/ })
    while ((await confirm.count()) > 0) await confirm.first().click()
    for (const summary of await page.locator('.line summary').all()) await summary.click()
    await page.locator('.line-head button').first().click()
    await serious(`${title}, answered`)
  }
})

test('fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  for (const title of REQUESTS) {
    await pick(page, title)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  }
})

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })
  test('replays the reading, with no total until it ends', async ({ page }) => {
    await expect(page.locator('.replay')).toContainText('Replaying')
    await expect(total(page)).toHaveCount(0)
    await expect(total(page)).toHaveText('$274.88')
    await page.getByRole('button', { name: 'Remove L1' }).click()
    await page.getByRole('button', { name: 'Replay' }).click()
    await expect(page.locator('.replay')).toContainText('Replaying')
    await expect(total(page)).toHaveText('$274.88')
  })
})
