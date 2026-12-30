import { test, expect } from '@playwright/test'

const WORDS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
const readSave = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ian-deepsea-v1')))

async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/math-spell')
  await expect(page.locator('.ms2-menu-title')).toBeInViewport()
  return errors
}
const area = (page) => page.locator('.ms2-container')
const asking = (page) => expect(page.locator('.ms2-choice').first()).toBeEnabled({ timeout: 30000 })
async function answer(page, right) {
  await asking(page)
  const [, a, op, b] = (await page.locator('.ms2-problem').textContent()).match(/(\d+) (.) (\d+)/)
  const word = WORDS[op === '+' ? +a + +b : op === '×' ? a * b : a - b]
  const names = await page.locator('.ms2-choice').allTextContents()
  expect(names).toContain(word)
  const index = names.findIndex((name) => (name === word) === right)
  await page.keyboard.press(String(index + 1))
  await expect(area(page)).toHaveAttribute('data-status', right ? 'caught' : 'missed')
  await expect(page.locator('.ms2-problem')).toContainText(`, ${word}`) // 맞혀도 틀려도 숫자와 단어를 함께 알려 준다
}

test.describe('math spell deep sea', () => {
  test.setTimeout(150000)

  test('a full dive earns stars, meets the creature and continues deeper', async ({ page }) => {
    const errors = await open(page, { 'ms2-cleared': [0, 1], 'ms2-stars': { 0: 3, 1: 2 } })
    await expect(page.locator('.ms2-level-btn')).toHaveCount(30)
    await expect(page.locator('.ms2-level-btn').nth(1)).toHaveAccessibleName('수심 350m, 별 2개')
    await expect(page.locator('.ms2-next')).toHaveText('다음 잠수는 수심 500m')
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await expect(page.locator('.ms2-menu')).toHaveCount(0)
    for (const right of [true, false, true, true, true]) await answer(page, right)
    expect((await readSave(page)).stars.slice(0, 4)).toEqual([3, 2, 2, 0]) // 결과 화면보다 먼저 저장된다
    const report = page.getByRole('dialog', { name: '수심 500m 도착' })
    await expect(report).toBeFocused({ timeout: 30000 })
    await expect(report.getByRole('img', { name: '별 2개' })).toBeVisible()
    await expect(report).toContainText('대왕오징어')
    for (const name of ['더 깊이', '다시 잠수', '바다 지도']) await expect(report.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    expect((await readSave(page)).seen).toContain('squid')
    await report.getByRole('button', { name: '더 깊이' }).click()
    await asking(page)
    await page.getByRole('button', { name: '바다 지도로' }).click()
    await expect(page.locator('.ms2-next')).toHaveText('다음 잠수는 수심 700m')
    expect(errors).toEqual([])
  })

  test('tapping a jellyfish catches it; the map scrolls to the deepest dive', async ({ page, isMobile }) => {
    await open(page)
    const last = page.locator('.ms2-level-btn').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    await last.click()
    await asking(page)
    const box = await page.locator('.ms2-cockpit').boundingBox(), view = page.viewportSize()
    // 창 안을 바둑판처럼 눌러 보면 해파리 하나는 반드시 걸린다
    const wide = view.width > box.height * 1.05, R = wide ? Math.min((box.height - 10) / 2, box.width * 0.28) : Math.min(box.width / 2 - 5, (box.height - 212) / 2 - 4)
    const cx = box.x + box.width / 2, cy = box.y + (wide ? box.height / 2 : R + 5)
    for (const [x, y] of [[0, 0], [-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3], [0, -0.45], [0, 0.45], [-0.5, 0], [0.5, 0]]) {
      if (await area(page).getAttribute('data-status') !== 'asking') break
      if (isMobile) await page.touchscreen.tap(cx + x * R, cy + y * R); else await page.mouse.click(cx + x * R, cy + y * R)
    }
    await expect(area(page)).toHaveAttribute('data-status', /caught|missed/)
  })

  test('three misses surface the submarine without a star', async ({ page }) => {
    await open(page)
    await page.locator('.ms2-level-btn').nth(7).click()
    for (let i = 0; i < 3; i++) await answer(page, false)
    const report = page.getByRole('dialog', { name: '물 위로 올라가요' })
    await expect(report).toBeVisible({ timeout: 30000 })
    await expect(report.getByRole('button', { name: '더 깊이' })).toHaveCount(0)
    expect((await readSave(page))?.stars?.[7] ?? 0).toBe(0)
    await report.getByRole('button', { name: '다시 잠수' }).click()
    await expect(report).toHaveCount(0)
  })

  test('English everywhere, no overflow, sound setting is kept', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', 'ian-deepsea-v1': { stars: Array(29).fill(1), seen: [] } })
    const hangul = () => area(page).evaluate((element) => [element.textContent, ...[...element.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text ?? '')))
    expect(await hangul()).toEqual([])
    const start = page.getByRole('button', { name: 'Start', exact: true })
    await expect(start).toBeInViewport({ ratio: 1 })
    await start.click()
    await asking(page)
    expect(await hangul()).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    const sound = page.getByRole('button', { name: 'Sound' })
    await expect(sound).toBeInViewport({ ratio: 1 })
    await sound.click()
    expect((await readSave(page)).muted).toBe(true)
    expect(errors).toEqual([])
  })

  test('broken saves, reduced motion, rotation and pause all keep the dive playable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const errors = await open(page, { 'ian-deepsea-v1': { stars: 'x', seen: 3, muted: 'yes' }, 'ms2-cleared': '{oops', 'ms2-stars': '[1' })
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await asking(page)
    const problem = await page.locator('.ms2-problem').textContent()
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: '계속하기' }).click()
    const { width, height } = page.viewportSize()
    await page.setViewportSize({ width: height, height: width })
    await page.waitForTimeout(300)
    await expect(page.locator('.ms2-problem')).toHaveText(problem)
    await answer(page, true)
    expect(errors).toEqual([])
  })
})
