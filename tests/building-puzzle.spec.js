import { expect, test } from '@playwright/test'
import { cardPuzzle, hintMove } from '../src/lib/buildingPuzzle.js'

test.setTimeout(90000)

const tile = (page, index) => page.locator(`[data-slide-index="${index}"]`)
const play = async page => {
  await page.goto('/game/building-puzzle')
  await expect(page.getByTestId('building-board')).toBeVisible({ timeout: 20000 })
}

test('the first card is solved with a hint, flips, and saves only its own difficulty', async ({ page, isMobile }) => {
  await play(page)
  const board = page.getByTestId('building-board')
  const puzzle = cardPuzzle(0, 0, 'easy')
  const move = hintMove(puzzle.route)
  await expect(board.locator('button')).toHaveCount(16)
  await expect(board.locator('.bbp-rail')).toHaveCount(4)
  await page.getByRole('button', { name: '힌트', exact: true }).click()
  await expect(tile(page, move.to)).toHaveAttribute('data-selectable', 'true')
  if (isMobile) await tile(page, move.to).tap()
  else await tile(page, move.to).click()
  await expect(page.getByTestId('building-success')).toBeVisible()
  await expect(page.locator('.bbp-medal strong')).toHaveText('1 / 48')
  await page.getByRole('button', { name: /뒤집어서 뒷면/ }).click()
  await expect(page.locator('.bbp-card-face')).toContainText('뒷면')
  await expect(page.getByTestId('building-success')).toHaveCount(0)
  await page.getByRole('button', { name: '강함', exact: true }).click()
  await expect(page.locator('.bbp-medal strong')).toHaveText('0 / 48')
  await page.getByRole('button', { name: '쉬움', exact: true }).click()
  await expect(page.locator('.bbp-medal strong')).toHaveText('1 / 48')
  await page.reload()
  await expect(page.locator('.bbp-medal strong')).toHaveText('1 / 48')
})

test('tap a block, move to a blank, undo, and use the deck', async ({ page }) => {
  await play(page)
  await page.getByRole('button', { name: '중간', exact: true }).click()
  const route = cardPuzzle(0, 0, 'medium').route
  const move = hintMove(route)
  await page.getByRole('button', { name: '비교하기', exact: true }).click()
  await expect(page.locator('.bbp-slot.is-mismatch').first()).toBeVisible()
  await tile(page, move.from).click()
  await expect(page.locator('.bbp-slot.is-mismatch')).toHaveCount(0)
  await expect(tile(page, move.to)).toHaveAttribute('data-selectable', 'true')
  await tile(page, move.to).click()
  await expect(tile(page, move.from)).toHaveAttribute('data-shape', '0')
  await page.getByRole('button', { name: '되돌리기', exact: true }).click()
  await expect(tile(page, move.from)).not.toHaveAttribute('data-shape', '0')
  await page.locator('.bbp-deck summary').click()
  await expect(page.locator('.bbp-deck-grid button')).toHaveCount(24)
  await page.getByRole('button', { name: '카드 24', exact: true }).click()
  await expect(page.locator('.bbp-card-tag')).toContainText('24 / 24')
  await page.getByRole('button', { name: /뒷면/ }).first().click()
  await expect(page.locator('.bbp-card-face')).toContainText('뒷면')
})

test('custom card is playable and the solver automatically completes it', async ({ page }) => {
  await play(page)
  await page.getByRole('button', { name: '내 카드', exact: true }).click()
  await page.getByRole('button', { name: '새로 그리기', exact: true }).click()
  await page.getByRole('button', { name: /로봇에게 문제 내기/ }).click()
  await expect(page.locator('.bbp-studio-note')).toContainText('빈칸')
  await page.locator('[data-design-index="15"]').click()
  await page.getByRole('button', { name: '세모', exact: true }).click()
  await page.locator('[data-design-index="14"]').click()
  await page.getByRole('button', { name: /로봇에게 문제 내기/ }).click()
  await expect(page.getByTestId('building-board')).toBeVisible({ timeout: 20000 })
  await page.clock.install()
  await page.getByRole('button', { name: '로봇 풀기', exact: true }).click()
  // Advance the shared pausable frame clock without depending on the CI CPU.
  for (let i = 0; i < 18 && !(await page.getByTestId('building-success').count()); i++) {
    await page.clock.runFor(500)
  }
  await expect(page.getByTestId('building-success')).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.bbp-status')).toContainText('로봇이 이안의 문제를 풀었어요')
  await page.getByRole('button', { name: '새 문제 만들기' }).click()
  await expect(page.locator('[data-design-index="14"]')).toHaveAttribute('data-shape', '3')
})

test('responsive board is fully accessible without horizontal scrolling; home and English work', async ({ page }) => {
  await page.goto('/')
  await page.locator('a.game-card[href="/game/building-puzzle"]').click()
  await expect(page.getByTestId('building-board')).toBeVisible({ timeout: 20000 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  const box = await page.getByTestId('building-board').boundingBox()
  expect(box.width).toBeGreaterThan(210)
  await page.locator('.session-home').click()
  await page.getByRole('button', { name: 'English' }).click()
  await page.locator('a.game-card[href="/game/building-puzzle"]').click()
  await expect(page.locator('.session-title')).toContainText('You Built It Wrong!')
  await expect(page.locator('.bbp-container')).not.toContainText(/[가-힣]/)
})

test('drag a shape into adjacent slot with pointer on desktop', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop pointer drag; touch tap is tested separately.')
  await play(page)
  const move = hintMove(cardPuzzle(0, 0, 'easy').route)
  const a = await tile(page, move.from).boundingBox(), b = await tile(page, move.to).boundingBox()
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByTestId('building-success')).toBeVisible()
})


test('touch drag works on an Android-sized Chromium viewport', async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'Native Chromium touch event integration test')
  await play(page)
  const move = hintMove(cardPuzzle(0, 0, 'easy').route)
  await tile(page, move.from).scrollIntoViewIfNeeded()
  const a = await tile(page, move.from).boundingBox(), b = await tile(page, move.to).boundingBox()
  const client = await page.context().newCDPSession(page)
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 }
  const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
  for (let i = 1; i <= 5; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + (end.x - start.x) * i / 5, y: start.y + (end.y - start.y) * i / 5 }] })
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.getByTestId('building-success')).toBeVisible()
  await client.detach()
})
