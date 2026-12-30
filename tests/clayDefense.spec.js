import { test, expect } from '@playwright/test'

const read = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ian-clay-v1')))
async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value) }, entries)
  await page.goto('/game/tower-defense')
  await expect(page.locator('.td-container')).toBeVisible({ timeout: 20000 })
  return errors
}
const gold = async (page) => Number(await page.locator('.td-stat.is-gold b').textContent())
const fits = (page) => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)

test.describe('clay tower defense', () => {
  // GPU 없는 테스트 환경은 3D를 CPU로 그려 게임 시계가 천천히 간다.
  test.setTimeout(150000)

  test('English everywhere, old record and mute carried over, controls on screen', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', 'tower-defense-best': '4321', 'td-muted': '1' })
    const start = page.getByRole('button', { name: 'Start game', exact: true })
    await expect(start).toBeInViewport({ ratio: 0.99 })
    await expect(page.locator('.td-note')).toHaveText('Best: 4,321')
    await expect(page.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false')
    await start.click()
    await expect(start).toHaveCount(0)
    await expect(page.locator('.td-slate')).toContainText('Scene 1')
    const hangul = await page.locator('.td-container').evaluate((element) => [element.textContent, ...[...element.querySelectorAll('[aria-label], [title]')].flatMap((node) => [node.getAttribute('aria-label'), node.getAttribute('title')])].filter((text) => /[가-힣]/.test(text ?? '')))
    expect(hangul).toEqual([])
    for (const button of await page.locator('.td-card, .td-skill, .td-tools button').all()) {
      await expect(button).toBeInViewport({ ratio: 0.99 })
      const box = await button.boundingBox()
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
    }
    expect(await fits(page)).toBe(true)
    await page.getByRole('button', { name: 'Sound' }).click()
    expect((await read(page)).muted).toBe(false)
    expect(errors).toEqual([])
  })

  test('a tower is built with the keyboard, grown, squashed and refunded', async ({ page }) => {
    const errors = await open(page)
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    expect(await gold(page)).toBe(75)
    await page.keyboard.press('1')
    await expect(page.getByRole('button', { name: /화살탑/ })).toHaveAttribute('aria-pressed', 'true')
    // 가로 화면은 판이 옆으로 누워 있어 길이 위아래로 뻗는다. 첫 자리는 길 위라 세워지지 않는다.
    const wide = await page.evaluate(() => innerWidth > innerHeight - 57)
    await page.keyboard.press(wide ? 'ArrowDown' : 'ArrowRight')
    await page.keyboard.press('Enter')
    expect(await gold(page)).toBe(75)
    await page.keyboard.press(wide ? 'ArrowRight' : 'ArrowDown')
    await page.keyboard.press('Enter')
    await expect.poll(() => gold(page)).toBe(25)
    await page.keyboard.press('Enter')
    const panel = page.getByRole('region', { name: '화살탑' })
    await expect(panel).toBeVisible()
    await expect(panel.getByRole('button', { name: /키우기/ })).toBeDisabled()
    await panel.getByRole('button', { name: /뭉치기/ }).click()
    await expect(panel).toHaveCount(0)
    await expect.poll(() => gold(page)).toBe(60)
    expect(errors).toEqual([])
  })

  test('tapping the grass builds where it was tapped, and rotating keeps the game', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await page.getByRole('button', { name: /화살탑/ }).click()
    const area = await page.locator('.td-field').boundingBox()
    // 판 한가운데 둘레를 조금씩 옮겨 가며 누르면 반드시 풀밭이 걸린다.
    for (const [dx, dy] of [[0, 0], [0, 24], [24, 0], [0, -24], [-24, 0], [40, 40]]) {
      if (await gold(page) < 75) break
      await page.mouse.click(area.x + area.width / 2 + dx, area.y + area.height * 0.46 + dy)
      await page.waitForTimeout(250)
    }
    expect(await gold(page)).toBe(25)
    const size = page.viewportSize()
    await page.setViewportSize({ width: size.height, height: size.width })
    await page.waitForTimeout(500)
    expect(await gold(page)).toBeGreaterThanOrEqual(25)
    expect(await fits(page)).toBe(true)
  })

  test('a broken save opens, and doing nothing ends with a retry', async ({ page }, info) => {
    const errors = await open(page, { 'ian-clay-v1': '{"best":"x","muted":"yes"}' })
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await expect(page.locator('.td-container')).toHaveAttribute('data-phase', 'wave', { timeout: 40000 })
    if (info.project.name !== 'desktop') return
    await page.getByRole('button', { name: '빠르기 1배' }).click()
    const result = page.getByRole('dialog')
    await expect(result).toBeVisible({ timeout: 130000 })
    await expect(result).toBeFocused()
    await result.getByRole('button', { name: '다시 찍기' }).click()
    await expect(result).toHaveCount(0)
    expect(await gold(page)).toBe(75)
    expect(errors).toEqual([])
  })

  test('without WebGL the game explains itself', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind.startsWith('webgl') ? null : original.call(this, kind, ...rest) }
    })
    await open(page)
    await expect(page.getByText('이 기기에서는 3D 화면을 열 수 없어요')).toBeVisible()
    await expect(page.locator('.td-sheet').getByRole('link', { name: '게임 목록으로' })).toBeVisible()
  })
})
