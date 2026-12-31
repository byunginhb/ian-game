import { test, expect } from '@playwright/test'

const read = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ian-swim-v1')))
async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value) }, entries)
  await page.goto('/game/swimming-race')
  await expect(page.locator('.aq-sheet')).toBeVisible({ timeout: 90000 })
  return errors
}
const box = (page) => page.locator('.aq-container')
const outside = (page) => page.evaluate(() => {
  const frame = document.querySelector('.aq-container').getBoundingClientRect()
  return [...document.querySelectorAll('.aq-container :is(button, h1, h2, .aq-caption, .aq-table li, .aq-facts dd, .aq-board li)')].filter((node) => { const r = node.getBoundingClientRect(); return r.width && (r.top < frame.top - 1 || r.bottom > frame.bottom + 1 || r.left < frame.left - 1 || r.right > frame.right + 1) }).map((node) => node.textContent)
})
const hangul = (page) => box(page).evaluate((node) => [node.textContent, ...[...node.querySelectorAll('[aria-label]')].map((one) => one.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text)))
/** 띠가 다 찬 팔을 누르는 로봇. 두 엄지처럼 서로 다른 손가락 번호를 쓴다. */
const robot = (page) => page.evaluate(() => {
  const press = (node, pointerId) => node.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId, isPrimary: pointerId === 2 }))
  window.setInterval(() => {
    if (document.querySelector('.aq-container')?.dataset.phase !== 'race') return
    const middle = document.querySelector('.aq-pad.is-middle:is(.is-dive, .is-spurt[data-ready])'), arm = document.querySelector('.aq-pad[data-next][data-full]')
    if (middle) press(middle, 4); if (arm) press(arm, arm.matches('.is-left') ? 2 : 3)
  }, 30)
})

test.describe('live swim race', () => {
  // GPU 없는 테스트 환경은 3D를 CPU로 그려 게임 시계가 천천히 간다.
  test.setTimeout(480000)

  test('English everywhere, old wins carried over, every control on screen', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', 'swimming-race-champions': '7' })
    await expect(page.locator('.aq-wins dd')).toHaveText('7')
    expect(await hangul(page)).toEqual([]); expect(await outside(page)).toEqual([])
    await page.getByRole('button', { name: 'Adults' }).click()
    expect((await read(page)).type).toBe('adult')
    await page.getByRole('button', { name: 'Start race' }).click()
    await expect(page.locator('.aq-pads')).toBeVisible({ timeout: 60000 })
    for (const button of await page.locator('.aq-pad, .aq-sound').all()) { const r = await button.boundingBox(); expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44) }
    expect(await hangul(page)).toEqual([]); expect(await outside(page)).toEqual([])
    await page.getByRole('button', { name: 'Sound' }).click()
    expect((await read(page)).muted).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    expect(errors).toEqual([])
  })

  test('two thumbs in rhythm win the heat, the record is saved at the touch, the replay can be skipped', async ({ page }) => {
    const errors = await open(page)
    await page.getByRole('button', { name: /어린이/ }).click()
    await page.getByRole('button', { name: '경기 시작' }).click()
    await robot(page)
    await expect(box(page)).toHaveAttribute('data-phase', 'touch', { timeout: 300000 })
    const { best, wins } = await read(page)
    expect(best.child).toBeGreaterThan(19); expect(best.child).toBeLessThan(30); expect(wins).toBe(0)
    await expect(page.getByRole('button', { name: '건너뛰기' })).toBeVisible({ timeout: 60000 })
    await page.getByRole('button', { name: '건너뛰기' }).click({ force: true })
    await expect(page.getByRole('dialog')).toBeFocused({ timeout: 60000 })
    await expect(page.locator('.aq-table li')).toHaveCount(6)
    await expect.poll(() => outside(page)).toEqual([]) // 자막판이 다 올라온 뒤
    await page.getByRole('button', { name: '준결승 출전' }).click()
    await expect(page.locator('.aq-bug')).toContainText('준결승')
    expect(errors).toEqual([])
  })

  test('keys dive and swim, pausing stops the clock', async ({ page }) => {
    const errors = await open(page, { 'ian-swim-v1': '{"wins":"x","best":7,"type":"shark"}' })
    await page.getByRole('button', { name: '경기 시작' }).click()
    await expect(page.locator('.aq-name')).toContainText('이안')
    await page.keyboard.press('Space') // 선수 소개는 넘길 수 있다
    await expect(box(page)).toHaveAttribute('data-phase', 'set', { timeout: 15000 })
    await expect(box(page)).toHaveAttribute('data-phase', 'race', { timeout: 60000 })
    await page.keyboard.press('Space')
    await expect(page.locator('.aq-pad.is-spurt')).toBeVisible({ timeout: 60000 })
    await expect(page.locator('.aq-pad[data-next]').first()).toBeVisible({ timeout: 90000 })
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('.aq-pad.is-right')).toHaveAttribute('data-next', 'true')
    await expect(page.locator('.aq-pad.is-left')).not.toHaveAttribute('data-next', 'true')
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    const clock = page.locator('.aq-bug strong'), stopped = await clock.textContent()
    await page.waitForTimeout(700)
    expect(await clock.textContent()).toBe(stopped)
    await page.getByRole('button', { name: '계속하기' }).click()
    await expect(clock).not.toHaveText(stopped)
    expect(errors).toEqual([])
  })

  test('buttons work while another finger rests on the screen', async ({ page }) => {
    await open(page)
    // 손가락 하나가 닿은 채로 누르면 모바일은 click을 보내지 않는다: 누름과 뗌만 흉내 낸다.
    const tap = (name) => page.getByRole('button', { name }).evaluate((node) => {
      const r = node.getBoundingClientRect(), at = { bubbles: true, button: 0, pointerId: 9, isPrimary: false, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }
      node.dispatchEvent(new PointerEvent('pointerdown', at)); node.dispatchEvent(new PointerEvent('pointerup', at))
    })
    await tap(/어른/)
    await expect(page.getByRole('button', { name: /어른/ })).toHaveAttribute('aria-pressed', 'true')
    await tap('경기 시작')
    await expect(box(page)).not.toHaveAttribute('data-phase', 'menu')
  })

  test('without WebGL the game explains itself', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind.startsWith('webgl') ? null : original.call(this, kind, ...rest) }
    })
    await open(page)
    await expect(page.getByText('이 기기에서는 3D 화면을 열 수 없어요')).toBeVisible()
    await expect(page.locator('.aq-sheet').getByRole('link', { name: '게임 목록으로' })).toBeVisible()
  })
})
