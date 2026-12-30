import { test, expect } from '@playwright/test'

const KEY = 'ian-microbe-v1'
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/help-me')
  await expect(page.locator('.hm-container')).toBeVisible({ timeout: 15000 })
  return errors
}
/** 모든 글과 단추가 놀이 화면 안에 들어 있는지 본다. */
const spilled = (page) => page.evaluate(() => {
  const box = document.querySelector('.hm-container').getBoundingClientRect()
  return [...document.querySelectorAll('.hm-scope :is(button, h1, h2, p, li, .hm-lens)')].filter((node) => { const r = node.getBoundingClientRect(); return r.width && (r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1 || r.right > box.right + 1) }).map((node) => node.textContent.slice(0, 20))
})
/** 시야 곳곳을 촘촘히 문지른다. */
async function scrubAll(page) {
  const box = await page.locator('.hm-field').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2
  await page.mouse.move(cx, cy); await page.mouse.down()
  for (let i = 0; i < 1400 && await page.locator('[data-phase="playing"]').count(); i++) {
    const far = box.width * 0.42 * Math.abs(Math.sin(i * 0.021))
    await page.mouse.move(cx + Math.cos(i * 0.31) * far, cy + Math.sin(i * 0.31) * far)
  }
  await page.mouse.up()
}

test.describe('scrub squad', () => {
  // GPU 없는 테스트 환경은 캔버스를 CPU로 그려 게임 시계가 천천히 간다.
  test.setTimeout(120000)

  test('English everywhere, everything fits, sound is remembered', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', [KEY]: { reached: 17, seen: ['ecoli'] } })
    const hangul = () => page.locator('.hm-container').evaluate((node) => [node.textContent, ...[...node.querySelectorAll('[aria-label]')].map((one) => one.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text)))
    expect(await hangul()).toEqual([]); expect(await spilled(page)).toEqual([])
    await page.getByRole('button', { name: 'Field notes' }).click(); expect(await hangul()).toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const start = page.getByRole('button', { name: 'Start', exact: true })
    await expect(start).toBeInViewport({ ratio: 1 })
    await start.click()
    await expect(start).toHaveCount(0)
    await expect(page.locator('.hm-container')).toHaveAttribute('data-phase', 'playing', { timeout: 15000 })
    expect(await hangul()).toEqual([]); expect(await spilled(page)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await page.getByRole('button', { name: 'Sound' }).click()
    expect((await saved(page)).muted).toBe(true)
    expect(errors).toEqual([])
  })

  test('a broken save still opens a playable game', async ({ page }) => {
    const errors = await open(page, { [KEY]: { reached: 'x', seen: 4, spare: { a: 1 } } })
    await page.getByRole('button', { name: '시작하기' }).click()
    await expect(page.locator('.hm-label')).toContainText('1단계')
    await expect(page.locator('.hm-container')).toHaveAttribute('data-phase', 'playing', { timeout: 15000 })
    expect(errors).toEqual([])
  })

  test('scrubbing washes a stage clean, saves at once and opens the next one', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: '시작하기' }).click()
    for (let round = 0; round < 3; round++) {
      await expect(page.locator('.hm-container')).toHaveAttribute('data-phase', 'playing', { timeout: 15000 })
      await scrubAll(page)
      const phase = await page.locator('.hm-container').getAttribute('data-phase')
      if (phase !== 'late' && phase !== 'playing') break
      await page.getByRole('button', { name: '다시 문지르기' }).click({ timeout: 60000 })
    }
    expect(await saved(page)).toMatchObject({ reached: 1, seen: ['yeast', 'spore'] })
    await expect(page.getByRole('heading', { name: '손바닥 깨끗!' })).toBeVisible({ timeout: 30000 })
    expect(await spilled(page)).toEqual([])
    await page.getByRole('button', { name: '다음 단계' }).click()
    await expect(page.locator('.hm-label')).toContainText('손등')
  })

  test('running out of time lets you retry the same stage', async ({ page }) => {
    await page.clock.install()
    await open(page, { [KEY]: { reached: 7 } })
    await page.getByRole('button', { name: '시작하기' }).click()
    for (let i = 0; i < 45 && await page.locator('[data-phase="late"]').count() === 0; i++) await page.clock.runFor(1000)
    await expect(page.getByRole('heading', { name: /무리가 남았어요/ })).toBeVisible()
    expect(await spilled(page)).toEqual([])
    await page.getByRole('button', { name: '다시 문지르기' }).click()
    await expect(page.locator('.hm-label')).toContainText('8단계')
    expect((await saved(page)).reached).toBe(7)
  })

  test('keyboard rubbing makes foam that lifts microbes, and pause stops the clock', async ({ page }) => {
    await page.clock.install()
    await open(page)
    await page.getByRole('button', { name: '시작하기' }).click()
    await page.clock.runFor(1600)
    await expect(page.locator('.hm-container')).toHaveAttribute('data-phase', 'playing')
    const left = async () => (await page.locator('.hm-species b').allTextContents()).reduce((sum, text) => sum + Number(text), 0)
    const before = await left()
    await page.keyboard.down(' ')
    for (let i = 0; i < 60 && await left() === before && await page.locator('[data-phase="playing"]').count(); i++) { const key = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'a', 'w', 'd'][i % 7]; await page.keyboard.down(key); await page.clock.runFor(330); await page.keyboard.up(key) }
    await page.keyboard.up(' ')
    expect(await left()).toBeLessThan(before)
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    const time = await page.locator('.hm-time').textContent()
    await page.clock.runFor(4000)
    await expect(page.locator('.hm-time')).toHaveText(time)
  })

  test('locked stages stay locked and unlocked ones can be replayed', async ({ page }) => {
    await open(page, { [KEY]: { reached: 3, spare: [10] } })
    await page.getByRole('button', { name: '단계 고르기' }).click()
    const slides = page.locator('.hm-rack button')
    await expect(slides).toHaveCount(18)
    await expect(slides.nth(4)).toBeDisabled()
    await expect(slides.first()).toContainText('20초')
    await slides.nth(2).click()
    await expect(page.locator('.hm-label')).toContainText('3단계')
    await expect(page.locator('.hm-species')).toContainText('곰팡이 덩어리')
  })
})
