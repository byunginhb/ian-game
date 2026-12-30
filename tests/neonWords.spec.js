import { test, expect } from '@playwright/test'

const readSave = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ian-neon-v1')))

async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/word-puzzle')
  await expect(page.locator('.wp-street')).toBeVisible({ timeout: 15000 })
  return errors
}
const spell = async (page, letters) => { for (const letter of letters) await page.getByRole('button', { name: letter.toUpperCase(), exact: true }).click() }
const fits = (page) => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)

test.describe('neon street', () => {
  test.setTimeout(90000)

  test('switches spell the word, the shop opens and the next one follows', async ({ page }) => {
    const errors = await open(page)
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await expect(page.locator('.wp-container')).toHaveAttribute('data-phase', 'playing')
    const switches = page.locator('.wp-key')
    await expect(switches).toHaveCount(26)
    for (const at of [0, 25]) await expect(switches.nth(at)).toBeInViewport({ ratio: 1 })
    const box = await switches.first().boundingBox()
    expect(box.height).toBeGreaterThanOrEqual(43)
    expect(box.width).toBeGreaterThanOrEqual(38)
    expect(await fits(page)).toBe(true)
    await spell(page, 'x')
    await expect(page.getByRole('img', { name: '퓨즈 4개 남음' })).toBeVisible()
    await spell(page, 'ca')
    await expect(page.locator('.wp-sr')).toHaveText('간판: C A _')
    await spell(page, 't')
    expect((await readSave(page)).stars[0]).toBe(2) // 불이 켜지는 연출 전에 이미 저장된다
    const result = page.getByRole('dialog')
    await expect(result).toBeFocused({ timeout: 30000 })
    await expect(result).toContainText('고양이 카페에 불이 켜졌어요')
    await expect(result.getByRole('heading')).toHaveText('CAT고양이')
    await expect(result.getByRole('button', { name: '소리 내어 듣기' })).toBeInViewport({ ratio: 1 })
    await result.getByRole('button', { name: '다음 가게' }).click()
    await expect(page.locator('.wp-brief')).toContainText('멍멍 짖어요')
    await page.getByRole('button', { name: '거리로 돌아가기' }).click()
    await expect(page.getByRole('button', { name: '1번 고양이 카페, cat, 별 2개' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('blowing every fuse shows the answer and lets the player retry', async ({ page }) => {
    await open(page, { 'ian-neon-v1': { stars: Array(26).fill(1) } })
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await spell(page, 'xzq')
    await expect(page.getByRole('dialog')).toContainText('DOLPHIN', { timeout: 30000 })
    await page.getByRole('button', { name: '다시 고치기' }).click()
    await expect(page.getByRole('img', { name: '퓨즈 3개 남음' })).toBeVisible()
    expect((await readSave(page))?.stars[26] ?? 0).toBe(0)
  })

  test('the old records light the same shops and the street scrolls to the last one', async ({ page }) => {
    await open(page, { 'wp-cleared': [0, 1, 29], 'wp-stars': { 0: 3, 1: 2 } })
    await expect(page.locator('.wp-total')).toContainText('켠 간판 3/30')
    await expect(page.locator('.wp-total')).toContainText('별 6/90')
    const last = page.getByRole('button', { name: '30번 보석 가게, diamond, 별 1개' })
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    await last.click()
    await expect(page.locator('.wp-brief')).toContainText('반짝이는 보석이에요')
  })

  test('English everywhere and a broken save still opens', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', 'ian-neon-v1': { stars: 'x', muted: 3 }, 'wp-cleared': '{oops', 'wp-stars': '7' })
    const hangul = () => page.locator('.wp-container').evaluate((root) => [root.textContent, ...[...root.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text)))
    expect(await hangul()).toEqual([])
    const start = page.getByRole('button', { name: 'Start', exact: true })
    await expect(start).toBeInViewport({ ratio: 1 })
    expect(await fits(page)).toBe(true)
    await start.click()
    await page.keyboard.type('cat')
    await expect(page.getByRole('dialog')).toContainText('The Cat Café is open again', { timeout: 30000 })
    expect(await hangul()).toEqual([])
    expect(await fits(page)).toBe(true)
    await page.getByRole('button', { name: 'Sound', exact: true }).click()
    expect((await readSave(page)).muted).toBe(true)
    await page.keyboard.press('Enter')
    await expect(page.locator('.wp-brief')).toContainText('I bark')
    expect(errors).toEqual([])
  })

  test('letters are ignored while the game is paused', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    await page.keyboard.press('c')
    await page.getByRole('button', { name: '계속하기' }).click()
    await expect(page.locator('.wp-sr')).toHaveText('간판: _ _ _')
    await page.keyboard.press('c')
    await expect(page.locator('.wp-sr')).toHaveText('간판: C _ _')
  })
})
