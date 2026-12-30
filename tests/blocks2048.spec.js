import { test, expect } from '@playwright/test'

const KEY = 'ian-2048-v2'
const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
const board = (...rows) => [...rows, ...Array.from({ length: 4 - rows.length }, () => [0, 0, 0, 0])]
async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/song-ian')
  await expect(page.locator('.t48-tile')).not.toHaveCount(0, { timeout: 20000 })
  return errors
}
const score = (page) => page.locator('.t48-score-value').first()

test.describe('2048 blocks', () => {
  // GPU 없는 테스트 환경은 3D를 CPU로 그려 느리다.
  test.setTimeout(90000)

  test('everything fits, reads in English and remembers the sound switch', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', [KEY]: { best: 900, top: 8192, game: { grid: board([2, 4, 8, 16], [32, 64, 128, 256]), score: 400 } } })
    const area = page.locator('.t48-container')
    expect(await area.evaluate((element) => [element.textContent, ...[...element.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text)))).toEqual([])
    for (const button of await area.getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 0.99 })
      const box = await button.boundingBox()
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40)
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await page.getByRole('button', { name: 'Sound' }).click()
    expect((await readSave(page)).muted).toBe(true)
    await expect(area.getByRole('button', { name: /Meteorite/ })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('swipes and rapid keys all count, undo takes back one move', async ({ page }) => {
    await open(page, { '2048-best': '320', [KEY]: { game: { grid: board([2, 2, 4, 8]), score: 0 } } })
    await expect(page.locator('.t48-score-value').nth(1)).toHaveText('320')
    const field = await page.locator('.t48-board').boundingBox(), x = field.x + field.width / 2, y = field.y + field.height / 2
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 60, y + 4, { steps: 4 }); await page.mouse.up()
    await expect(score(page)).toHaveText('4')
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft')
    await expect(score(page)).not.toHaveText('4')
    const last = await score(page).textContent()
    await page.getByRole('button', { name: '되돌리기' }).click()
    await expect(score(page)).not.toHaveText(last)
    await expect(page.getByRole('button', { name: '되돌리기' })).toBeDisabled()
  })

  test('a reload continues the same board', async ({ page }) => {
    await open(page)
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key)
    const before = await page.locator('.t48-tile').allTextContents()
    await page.reload()
    await expect(page.locator('.t48-tile')).toHaveText(before)
  })

  test('reaching 2048 is saved at once, then play goes on', async ({ page }) => {
    await open(page, { [KEY]: { best: 10, top: 1024, game: { grid: board([1024, 1024, 0, 0]), score: 9000 } } })
    await page.keyboard.press('ArrowLeft')
    expect(await readSave(page)).toMatchObject({ best: 11048, top: 2048 })
    const dialog = page.getByRole('dialog', { name: '다이아몬드 완성' })
    await expect(dialog).toBeFocused({ timeout: 20000 })
    await page.keyboard.press('ArrowRight')
    await expect(score(page)).toHaveText('11,048')
    await dialog.getByRole('button', { name: '계속하기' }).click()
    await expect(dialog).toHaveCount(0)
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.t48-tile')).toHaveCount(3)
  })

  test('a full board ends, and one move can be taken back', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0 })
    await open(page, { [KEY]: { game: { grid: [[4, 8, 16, 0], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]], score: 60 } } })
    await page.keyboard.press('ArrowRight')
    const dialog = page.getByRole('dialog', { name: '더 밀 곳이 없어요' })
    await expect(dialog).toBeVisible({ timeout: 20000 })
    for (const button of await dialog.getByRole('button').all()) await expect(button).toBeInViewport({ ratio: 0.99 })
    await dialog.getByRole('button', { name: '한 수 무르기' }).click()
    await expect(page.locator('.t48-tile')).toHaveCount(15)
  })

  test('samples explain themselves, empty ones say how to fill them', async ({ page }) => {
    await open(page, { [KEY]: { top: 8, game: { grid: board([2, 8]).map((row) => [...row, 0, 0, 0].slice(0, 4)), score: 8 } } })
    await page.getByRole('button', { name: '화강암, 8' }).click()
    await expect(page.locator('.t48-label')).toContainText('마그마')
    await page.getByRole('button', { name: '16, 아직 만들지 않음' }).click()
    await expect(page.locator('.t48-label')).toContainText('8 두 개를 합치면')
  })

  test('a broken save starts a fresh board', async ({ page }) => {
    const errors = await open(page, { [KEY]: { best: 'x', top: 3, game: { grid: 'x' }, muted: 'yes' } })
    await expect(page.locator('.t48-tile')).toHaveCount(2)
    expect(errors).toEqual([])
  })

  test('without WebGL the numbers are still playable', async ({ page }) => {
    await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest) } })
    const errors = await open(page, { [KEY]: { game: { grid: board([2, 2, 0, 0]), score: 0 } } })
    await expect(page.locator('.t48-container')).toHaveClass(/is-flat/)
    await expect(page.locator('.t48-tile').first()).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('ArrowLeft')
    await expect(score(page)).toHaveText('4')
    expect(errors).toEqual([])
  })
})
