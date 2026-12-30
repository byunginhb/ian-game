import { test, expect } from '@playwright/test'

const KEY = 'ian-pixelcat-v1'
const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
const line = (page) => page.locator('.gb-room [role="status"]')
const button = (page, name) => page.getByRole('button', { name, exact: true })

async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/code-adventure')
  await expect(page.locator('.gb-room')).toBeVisible({ timeout: 15000 })
  return errors
}

test.describe('pixel cat handheld', () => {
  test.setTimeout(60000)

  test('English everywhere, big buttons inside the screen, no overflow', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en' })
    const room = page.locator('.gb-room')
    const hangul = () => room.evaluate((element) => [element.textContent, ...[...element.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text ?? '')))
    const checkButtons = async () => {
      expect(await hangul()).toEqual([])
      const small = await room.evaluate((element) => [...element.querySelectorAll('button')].map((node) => { const box = node.getBoundingClientRect(); return { name: node.getAttribute('aria-label'), w: Math.round(box.width), h: Math.round(box.height), out: box.left < -1 || box.top < 0 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 } }).filter((box) => box.w < 44 || box.h < 44 || box.out))
      expect(small).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    }
    await checkButtons()
    await button(page, 'Start').click()
    await expect(room).toHaveAttribute('data-phase', 'playing')
    await checkButtons()
    await button(page, 'Sound').click()
    await expect(button(page, 'Sound')).toHaveAttribute('aria-pressed', 'false')
    expect((await readSave(page)).muted).toBe(true)
    expect(errors).toEqual([])
  })

  test('clears a stage with the pad, saves three stars and opens the next one', async ({ page }) => {
    const errors = await open(page)
    await button(page, '시작하기').click()
    await button(page, '오른쪽').click()
    await expect(page.locator('.ca-command-item')).toHaveText(['오른쪽'])
    await button(page, '실행').click()
    await expect(line(page)).toHaveText('완벽해! 최고의 프로그램이야')
    expect((await readSave(page)).stars[0]).toBe(3)
    await button(page, '다음 판').click()
    await expect(page.locator('.ca-command-item')).toHaveCount(0)
    await expect(line(page)).toHaveText('오른쪽으로 두 번!')
    await button(page, '레벨 선택 메뉴').click()
    await expect(button(page, '1판 한 칸 이동, 별 3개')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('a crash names the wrong command and keeps the part that worked', async ({ page }) => {
    await open(page, { [KEY]: { stars: [3, 3, 3, 3, 3] } })
    await button(page, '시작하기').click()
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key)
    await page.keyboard.press('Enter')
    await expect(line(page)).toHaveText('2번 명령에서 쿵! A로 고쳐요')
    await expect(page.locator('.ca-command-item[aria-current="step"]')).toHaveCount(1)
    await page.keyboard.press('Enter')
    await expect(page.locator('.ca-command-item')).toHaveCount(1)
    await page.keyboard.press('Backspace')
    await expect(page.locator('.ca-command-item')).toHaveCount(0)
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter')
    await expect(line(page)).toHaveText('별까지 더! A로 이어 짜요')
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key)
    await expect(page.locator('.ca-command-item')).toHaveCount(5)
    await page.keyboard.press('Enter')
    await expect(page.locator('.gb-room')).toHaveAttribute('data-mode', 'clear')
  })

  test('old records carry over and a broken save still plays', async ({ page }) => {
    await open(page, { 'code-adventure-cleared': [0, 1, 2, 3, 4, 5] })
    await expect(button(page, '6판 처음 만난 벽, 별 1개')).toBeVisible()
    await expect(button(page, '7판 벽 돌아가기, 별 0개')).toHaveAttribute('aria-pressed', 'true')
    const errors = await open(page, { [KEY]: { stars: { a: 1 }, muted: 'yes' }, 'code-adventure-cleared': '{broken' })
    await button(page, '시작하기').click()
    await expect(page.locator('.gb-room')).toHaveAttribute('data-phase', 'playing')
    expect(errors).toEqual([])
  })

  test('repeat commands finish the last stage and reach the ending', async ({ page }) => {
    await open(page, { [KEY]: { stars: [...Array(29).fill(3), 0] } })
    await button(page, '시작하기').click()
    const repeat = button(page, '마지막 명령 반복 바꾸기')
    for (const [dir, times] of [['오른쪽', 1], ['위', 2], ['왼쪽', 1], ['위', 1], ['위', 3], ['아래', 1], ['아래', 3], ['오른쪽', 1], ['아래', 2], ['오른쪽', 2], ['위', 1], ['오른쪽', 2], ['아래', 1], ['오른쪽', 1], ['위', 3], ['왼쪽', 1], ['위', 3], ['오른쪽', 1]]) {
      await button(page, dir).click()
      for (let i = 1; i < times; i++) await repeat.click()
    }
    await expect(page.locator('.ca-command-item').nth(4)).toHaveText('위 ×3')
    await button(page, '실행').click()
    await expect(page.locator('.gb-room')).toHaveAttribute('data-mode', 'clear', { timeout: 40000 })
    expect((await readSave(page)).stars[29]).toBe(3)
    await button(page, '마지막 이야기').click()
    await expect(page.locator('.gb-room')).toHaveAttribute('data-phase', 'ending')
    await button(page, '처음 화면으로').click()
    await expect(button(page, '시작하기')).toBeVisible()
  })

  test('pausing holds the cat, and turning the device keeps the program', async ({ page }) => {
    await open(page, { [KEY]: { stars: Array(15).fill(3) } })
    await button(page, '시작하기').click()
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key)
    await button(page, '실행').click()
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    const mark = await page.locator('.ca-command-item').evaluateAll((items) => items.findIndex((item) => item.getAttribute('aria-current')))
    await page.waitForTimeout(900)
    expect(await page.locator('.ca-command-item').evaluateAll((items) => items.findIndex((item) => item.getAttribute('aria-current')))).toBe(mark)
    const size = page.viewportSize()
    await page.setViewportSize({ width: size.height, height: size.width })
    await page.getByRole('button', { name: '계속하기' }).click()
    await expect(page.locator('.gb-room')).toHaveAttribute('data-mode', 'clear')
    await expect(page.locator('.ca-command-item')).toHaveCount(5)
    await expect(button(page, '다음 판')).toBeInViewport({ ratio: 0.99 })
  })
})
