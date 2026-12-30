import { test, expect } from '@playwright/test'
import { bestMove, CLEAR_TIME, createTetris } from '../src/lib/tetris.js'

const KEY = 'ian-tetris-v1'
const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
const score = (page) => page.locator('.tt-side-value').first()

async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/tetris')
  await expect(page.locator('.tt-intro')).toBeVisible({ timeout: 15000 })
  return errors
}
const start = (page) => page.getByRole('button', { name: '게임 시작', exact: true }).click()

test.describe('tetris', () => {
  test.setTimeout(90000)

  test('English everywhere, controls on screen, no overflow', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', [KEY]: { best: 4200 } })
    const area = page.locator('.tt-container')
    const hangul = () => area.evaluate((element) => [element.textContent, ...[...element.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text ?? '')))
    await expect(area).toContainText('4,200')
    const button = page.getByRole('button', { name: 'Start', exact: true })
    await expect(button).toBeInViewport({ ratio: 0.99 })
    expect(await hangul()).toEqual([])
    await button.click()
    await expect(area).toHaveAttribute('data-phase', 'playing')
    expect(await hangul()).toEqual([])
    const wide = page.viewportSize().width >= 900
    for (const name of [...(wide ? [] : ['Move left', 'Move down', 'Rotate', 'Move right', 'Hard drop']), 'Hold piece', 'Sound']) {
      const control = page.getByRole('button', { name, exact: true }), box = await control.boundingBox()
      await expect(control).toBeInViewport({ ratio: 0.99 })
      expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await page.getByRole('button', { name: 'Sound' }).click()
    expect((await readSave(page)).muted).toBe(true)
    expect(errors).toEqual([])
  })

  test('a broken save still opens a playable game', async ({ page }) => {
    const errors = await open(page, { [KEY]: { best: 'x', lines: -3, muted: 'yes' } })
    await start(page)
    await page.keyboard.press('Space')
    await expect(score(page)).not.toHaveText('0')
    expect(errors).toEqual([])
  })

  test('a piece cannot lock twice while a row is shattering', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.2 })
    await open(page)
    await start(page)
    // 같은 난수로 같은 조각을 받는 규칙을 따로 돌려 줄이 찰 때까지 누를 키를 알아낸다.
    const twin = createTetris({ random: () => 0.2 })
    while (twin.phase === 'playing') {
      const move = bestMove(twin)
      for (let i = 0; i < move.turns; i++) { twin.turn(1); await page.keyboard.press('ArrowUp') }
      for (let i = 0; i < Math.abs(move.shift); i++) { twin.shift(Math.sign(move.shift)); await page.keyboard.press(move.shift < 0 ? 'ArrowLeft' : 'ArrowRight') }
      twin.drop()
      if (twin.phase !== 'clearing') { await page.keyboard.press('Space'); continue }
      // 마지막 조각과 그 뒤의 헛누름은 한 번에 넣어야 느린 기계에서도 깨지는 동안에 들어간다.
      await page.evaluate(() => { for (let i = 0; i < 5; i++) for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: ' ' })) })
    }
    const lines = page.locator('.tt-side-value').nth(2)
    await expect(lines).toHaveText(String(twin.lines))
    const before = Number(await score(page).textContent())
    expect(Math.abs(before - twin.score)).toBeLessThan(30) // 내려오는 동안 떨어진 거리만큼은 다를 수 있다.
    await page.waitForTimeout(CLEAR_TIME * 1000 + 700)
    await page.keyboard.press('Space')
    await expect(score(page)).not.toHaveText(String(before))
    await expect(lines).toHaveText(String(twin.lines))
  })

  test('holding a button repeats, letting go or pausing stops it', async ({ page }) => {
    await open(page)
    await start(page)
    await page.keyboard.down('ArrowDown')
    await expect.poll(async () => Number(await score(page).textContent())).toBeGreaterThan(4)
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    await page.getByRole('button', { name: /계속하기/ }).click()
    const paused = Number(await score(page).textContent())
    await page.waitForTimeout(500)
    expect(Number(await score(page).textContent())).toBe(paused)
    await page.keyboard.up('ArrowDown')
  })

  test('a downward flick drops, a second finger is ignored', async ({ page }) => {
    await open(page)
    await start(page)
    const touch = (events) => page.evaluate((list) => {
      const area = document.querySelector('.tt-game-area'), box = area.getBoundingClientRect()
      for (const [type, pointerId, x, y] of list) area.dispatchEvent(new PointerEvent(type, { pointerId, isPrimary: pointerId === 1, button: 0, bubbles: true, clientX: box.x + box.width / 2 + x, clientY: box.y + 60 + y }))
    }, events)
    await page.evaluate(() => { Element.prototype.setPointerCapture = () => {} })
    await touch([['pointerdown', 1, 0, 0], ['pointerdown', 2, 40, 0], ['pointermove', 2, 40, 160], ['pointerup', 2, 40, 160]])
    await expect(score(page)).toHaveText('0')
    await touch([['pointermove', 1, 2, 150], ['pointerup', 1, 2, 150]])
    await expect(score(page)).not.toHaveText('0')
  })

  test('a full window ends the game, saves at once and starts over', async ({ page }) => {
    await open(page)
    await start(page)
    const area = page.locator('.tt-container')
    for (let i = 0; i < 60 && await area.getAttribute('data-phase') === 'playing'; i++) await page.keyboard.press('Space')
    await expect(area).not.toHaveAttribute('data-phase', 'playing')
    const { best } = await readSave(page)
    expect(best).toBeGreaterThan(0)
    const card = page.getByRole('dialog', { name: '창이 가득 찼어요' })
    await expect(card).toBeFocused({ timeout: 30000 })
    await expect(card).toBeInViewport({ ratio: 0.99 })
    await expect(card).toContainText(best.toLocaleString())
    await card.getByRole('button', { name: '다시 시작' }).click()
    await expect(score(page)).toHaveText('0')
    await expect(area).toHaveAttribute('data-phase', 'playing')
  })
})
