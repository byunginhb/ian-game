import { test, expect } from '@playwright/test'
import { STEP, createSuika } from '../src/lib/suika.js'

const SAVE_KEY = 'ian-suika-v2'
const made = (counts = {}) => Array.from({ length: 11 }, (_, level) => counts[level] ?? 0)

/** 곧 넘치는 판. 엔진으로 직접 만들어 실제로 끝나는 것까지 확인한 저장본만 쓴다. */
function almostFull() {
  for (;;) {
    const game = createSuika()
    let snapshot = null
    for (let i = 0; i < 500 && !game.over; i++) {
      if (game.overflow === 0) snapshot = null
      game.drop(Math.random() * 420)
      for (let s = 0; s < 0.6 / STEP; s++) { game.step(); if (game.overflow > 1) snapshot ??= game.snapshot() }
    }
    if (!snapshot) continue
    const replay = createSuika({ snapshot: { ...snapshot, shakes: 0 } })
    for (let s = 0; s < 6 / STEP; s++) replay.step()
    if (replay.over) return { ...snapshot, shakes: 0 }
  }
}

async function open(page, save) {
  await page.goto('/')
  if (save) await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [SAVE_KEY, save])
  await page.goto('/game/suika')
  await expect(page.locator('.sk-board')).toBeVisible({ timeout: 15000 })
}

const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const leaveAndReadSave = async (page) => { await page.locator('.session-home').click(); await expect(page.locator('.game-card').first()).toBeVisible(); return readSave(page) }

test.describe('suika', () => {
  // GPU 없는 테스트 환경은 캔버스를 CPU로 그려 게임 시계가 천천히 간다.
  test.setTimeout(90000)

  test('the first drop hides the hint, unlocks shaking and lands where the pointer was released', async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await open(page)
    await page.getByRole('button', { name: '게임 시작' }).click()
    await expect(page.locator('.sk-guide-note')).toBeVisible()
    const shake = page.getByRole('button', { name: /상자 흔들기/ })
    await expect(shake).toBeDisabled()

    const field = await page.locator('.sk-playfield').boundingBox()
    const place = await page.locator('.sk-container').evaluate((element) => ({ left: parseFloat(element.style.getPropertyValue('--sk-left')), scale: Number(element.style.getPropertyValue('--sk-scale')) }))
    const x = field.x + place.left + 300 * place.scale, y = field.y + field.height * 0.45
    await page.mouse.move(x - 60, y); await page.mouse.down(); await page.mouse.move(x, y, { steps: 4 }); await page.mouse.up()
    await expect(page.locator('.sk-guide-note')).toHaveCount(0)
    await expect(shake).toBeEnabled()
    await shake.click()
    await expect(shake).toHaveAccessibleName('상자 흔들기, 1번 남음')

    const { snapshot, played } = await leaveAndReadSave(page)
    expect(played).toBe(true)
    expect(snapshot.fruits).toHaveLength(1)
    expect(snapshot.fruits[0][1]).toBeGreaterThan(200)
    expect(errors).toEqual([])
  })

  test('the keyboard moves the magpie and drops fruit', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: '게임 시작' }).click()
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(1500)
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: /상자 흔들기/ })).toBeEnabled()
    const { snapshot } = await leaveAndReadSave(page)
    expect(snapshot.fruits[0][1]).toBeLessThan(190)
  })

  test('two melons become a watermelon and the run can be resumed later', async ({ page }) => {
    await open(page, { best: 50, played: true, snapshot: { score: 100, shakes: 1, current: 0, next: 1, made: made({ 9: 2 }), fruits: [[9, 121, 430, 0], [9, 300, 430, 0]] } })
    await page.getByRole('button', { name: /이어서 하기/ }).click()
    await expect(page.locator('.sk-banner')).toHaveText('수박이다!')
    await expect(page.locator('.sk-sign-score strong')).toHaveText('155')
    await expect(page.getByRole('button', { name: '상자 흔들기, 2번 남음' })).toBeVisible()
    const { snapshot } = await leaveAndReadSave(page)
    expect(snapshot.fruits.map(([level]) => level)).toEqual([10])
    await page.goto('/game/suika')
    await expect(page.getByRole('button', { name: /이어서 하기 155점/ })).toBeVisible()
  })

  test('an overflowing crate prints the receipt, keeps the record and starts over clean', async ({ page }) => {
    const snapshot = almostFull()
    await open(page, { best: 10, played: true, snapshot })
    await page.getByRole('button', { name: /이어서 하기/ }).click()
    const receipt = page.getByRole('dialog', { name: '과일 영수증' })
    await expect(receipt).toBeVisible({ timeout: 60000 })
    await expect(receipt).toBeFocused()
    await expect(receipt.locator('.sk-stamp')).toHaveText('최고 기록!')
    const numbers = (await receipt.locator('td:last-child').allTextContents()).map((text) => Number(text.replace(/,/g, '')))
    const total = Number((await receipt.locator('.sk-total strong').textContent()).replace(/,/g, ''))
    expect(numbers.reduce((sum, value) => sum + value, 0)).toBe(total)
    expect(await readSave(page)).toMatchObject({ best: total, snapshot: null })
    await receipt.getByRole('button', { name: '다시 시작' }).click()
    await expect(receipt).toHaveCount(0)
    await expect(page.locator('.sk-sign-score strong')).toHaveText('0')
  })

  test('a small split-screen window still shows a playable crate', async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width: 375, height: 420 })
    await open(page)
    await page.getByRole('button', { name: '게임 시작' }).click()
    await expect(page.locator('.sk-sign-score')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('switching apps saves the run, and abandoning a record run keeps the record', async ({ page }) => {
    const snapshot = { score: 3000, shakes: 1, current: 0, next: 1, made: made({ 5: 3 }), fruits: [[5, 100, 469, 0]] }
    await open(page, { best: 100, played: true, snapshot })
    await page.getByRole('button', { name: /이어서 하기/ }).click()
    expect((await readSave(page)).snapshot.score).toBe(3000)
    await page.mouse.click(page.viewportSize().width / 2, page.viewportSize().height * 0.6)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
    })
    expect((await readSave(page)).snapshot.fruits.length).toBe(2)
    await page.getByRole('button', { name: '계속하기' }).click()
    await leaveAndReadSave(page)
    await page.goto('/game/suika')
    await page.getByRole('button', { name: '새로 게임 시작' }).click()
    expect(await readSave(page)).toMatchObject({ best: 3000, snapshot: null })
  })

  test('every word on screen follows the English setting', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ian-language', 'en'))
    await open(page, { best: 10, played: true, snapshot: almostFull() })
    const text = page.locator('.sk-container')
    await expect(page.getByRole('heading', { name: 'Watermelon Merge' })).toBeInViewport({ ratio: 1 })
    await expect(text).not.toContainText(/[가-힣]/)
    await page.getByRole('button', { name: /^Continue/ }).click()
    await expect(page.getByRole('button', { name: 'Shake the crate, 0 left' })).toBeInViewport({ ratio: 1 })
    await expect(text).not.toContainText(/[가-힣]/)
    await expect(page.getByRole('dialog', { name: 'Fruit receipt' })).toBeVisible({ timeout: 60000 })
    await expect(text).not.toContainText(/[가-힣]/)
    expect(await text.evaluate((element) => [...element.querySelectorAll('[aria-label]')].filter((node) => /[가-힣]/.test(node.getAttribute('aria-label'))).length)).toBe(0)
  })

  test('a broken save falls back to a fresh start, and sound choice is remembered', async ({ page }) => {
    await open(page, { best: 'x', snapshot: { fruits: 'nope' } })
    await expect(page.getByRole('button', { name: /이어서 하기/ })).toHaveCount(0)
    const sound = page.getByRole('button', { name: '소리' })
    await expect(sound).toHaveAttribute('aria-pressed', 'true')
    await sound.click()
    await page.reload()
    await expect(sound).toHaveAttribute('aria-pressed', 'false')
  })

  test('the whole crate and its controls fit on one screen', async ({ page }) => {
    await open(page)
    const fits = () => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)
    await page.getByRole('button', { name: '게임 시작' }).click()
    await expect(page.locator('.sk-shake')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.sk-sign-score')).toBeInViewport({ ratio: 1 })
    expect(await fits()).toBe(true)
  })
})
