import { test, expect } from '@playwright/test'

const KEY = 'ian-fruit-v1'
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  // 셰이더가 깨지면 오류 없이 과일만 사라지므로 콘솔도 본다.
  page.on('console', (message) => { if (message.type() === 'error' && message.text().includes('THREE')) errors.push(message.text().slice(0, 300)) })
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/fruit-slash?probe')
  await expect(page.locator('.fs-intro')).toBeVisible({ timeout: 30000 })
  return errors
}
const start = (page) => page.getByRole('button', { name: '시작', exact: true }).click()
const score = async (page) => Number((await page.locator('.fs-score strong').textContent()).replace(',', ''))
/** 지금 화면에 떠 있는 과일을 가로질러 긋는다. ids를 주면 손가락 여러 개로 하나씩. */
const swipe = (page, fingers = 1) => page.evaluate((fingers) => {
  const area = document.querySelector('.fs-area'), box = area.getBoundingClientRect(), stage = document.querySelector('.fs-canvas').probe
  const all = stage.spots(), fruit = all.filter((spot) => spot.kind !== 'bulb' && spot.y < box.height - 10 && spot.y > 10 && !all.some((other) => other.kind === 'bulb' && Math.hypot(other.x - spot.x, other.y - spot.y) < other.r + spot.r * 2.2))
  if (fruit.length < fingers) return 0
  const fire = (type, id, x, y) => area.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: id === 1, pointerType: 'touch', bubbles: true, button: 0, clientX: box.left + x, clientY: box.top + y }))
  const picked = fruit.slice(0, fingers)
  picked.forEach((spot, i) => fire('pointerdown', i + 1, spot.x - spot.r * 1.6, spot.y))
  picked.forEach((spot, i) => fire('pointermove', i + 1, spot.x + spot.r * 1.6, spot.y))
  picked.forEach((spot, i) => fire('pointerup', i + 1, spot.x + spot.r * 1.6, spot.y))
  return picked.length
}, fingers)

test.describe('fruit slash', () => {
  // GPU 없는 테스트 환경은 과일 그림을 CPU로 구워 느리다.
  test.setTimeout(120000)

  test('English everywhere, everything fits, sound and old best are kept', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', 'fruit-slash-best': '1234' })
    const area = page.locator('.fs-container')
    const hangul = () => area.evaluate((element) => [element.textContent, ...[...element.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text ?? '')))
    await expect(area).toContainText('1,234')
    const button = page.getByRole('button', { name: 'Start', exact: true }), sound = page.getByRole('button', { name: 'Sound' })
    for (const control of [button, sound]) { await expect(control).toBeInViewport({ ratio: 0.99 }); const box = await control.boundingBox(); expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44) }
    for (const text of await page.locator('.fs-intro > *').all()) await expect(text).toBeInViewport({ ratio: 0.99 })
    expect(await hangul()).toEqual([])
    await sound.click()
    expect((await saved(page)).muted).toBe(true)
    await button.click()
    await expect(page.locator('.fs-time')).toBeVisible()
    expect(await hangul()).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    expect(errors).toEqual([])
  })

  test('one jump across a fruit cuts it, two fingers cut two', async ({ page }) => {
    const errors = await open(page)
    await start(page)
    await expect.poll(() => swipe(page), { timeout: 40000, intervals: [60] }).toBe(1)
    await expect.poll(() => score(page), { timeout: 30000 }).toBeGreaterThanOrEqual(10)
    const before = await score(page)
    await expect.poll(() => swipe(page, 2), { timeout: 60000, intervals: [60] }).toBe(2)
    await expect.poll(() => score(page), { timeout: 30000 }).toBeGreaterThanOrEqual(before + 20)
    expect(errors).toEqual([])
  })

  test('the round ends by itself, saves the best at once and starts over', async ({ page }) => {
    const errors = await open(page, { [KEY]: '{"best":"broken"}' })
    await start(page)
    await expect.poll(() => swipe(page), { timeout: 40000, intervals: [60] }).toBe(1)
    await page.evaluate(() => document.querySelector('.fs-canvas').probe.skip(29))
    const result = page.getByRole('dialog')
    await expect(result).toBeVisible({ timeout: 40000 })
    const best = (await saved(page)).best
    expect(best).toBeGreaterThanOrEqual(10)
    await expect(result).toContainText(best.toLocaleString('en-US'))
    for (const part of await result.locator('h2, .fs-total, .fs-tally, .fs-button').all()) await expect(part).toBeInViewport({ ratio: 0.99 })
    // 스페이스를 누른 채 끝나도 결과가 넘어가지 않게 제목에 포커스가 간다.
    await expect(result.getByRole('heading')).toBeFocused()
    await page.keyboard.press(' ')
    await expect(result).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(result).toHaveCount(0)
    await expect(page.locator('.fs-score strong')).toHaveText('0')
    expect(errors).toEqual([])
  })

  test('keyboard: arrows with space cut fruit, pause freezes the clock', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', '키보드는 데스크톱에서 본다')
    await open(page)
    await page.keyboard.press('Enter')
    await expect(page.locator('.fs-time')).toBeVisible()
    await page.evaluate(() => { const stage = document.querySelector('.fs-canvas').probe, { width, height } = stage.size(); window.target = stage.round(); window.target.put({ kind: 'orange', x: width / 2 + 90, y: height * 0.55 }) })
    await page.keyboard.down(' '); await page.keyboard.down('ArrowRight')
    await expect(page.locator('.fs-aim')).toBeVisible()
    await expect.poll(() => score(page), { timeout: 20000 }).toBeGreaterThanOrEqual(10)
    await page.keyboard.up('ArrowRight'); await page.keyboard.up(' ')
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    const left = await page.evaluate(() => window.target.view().left)
    await page.waitForTimeout(700)
    expect(await page.evaluate(() => window.target.view().left)).toBe(left)
  })

  test('models on stage always match the fruit in the rules, into the rush', async ({ page }) => {
    const errors = await open(page)
    await start(page)
    await expect.poll(() => page.evaluate(() => document.querySelector('.fs-canvas').probe.count().fruit), { timeout: 40000 }).toBeGreaterThan(0)
    await expect.poll(() => page.evaluate(() => document.querySelector('.fs-canvas').probe.ready().includes('bulb')), { timeout: 60000 }).toBe(true)
    for (const seconds of [9, 9, 6, 2.5]) {
      const { items, flying, models, fruit } = await page.evaluate((seconds) => { const stage = document.querySelector('.fs-canvas').probe; if (stage.round().view().left > seconds + 1) stage.skip(seconds); return stage.count() }, seconds)
      expect(flying).toBe(items); expect(models).toBe(fruit)
    }
    expect(errors).toEqual([])
  })

  test('turning the screen after the best shot keeps the photo in shape', async ({ page }, info) => {
    test.skip(info.project.name !== 'android', '세로로 시작해 돌려 본다')
    await open(page)
    await start(page)
    await expect.poll(() => swipe(page), { timeout: 40000, intervals: [60] }).toBe(1)
    await expect.poll(() => page.evaluate(() => document.querySelector('.fs-canvas').probe.filmed), { timeout: 20000 }).toBe(true)
    const { width, height } = page.viewportSize()
    await page.setViewportSize({ width: height, height: width })
    await expect.poll(() => page.evaluate(() => { const { width, height } = document.querySelector('.fs-canvas'); return width > height })).toBe(true)
    await page.evaluate(() => document.querySelector('.fs-canvas').probe.skip(29.9))
    const photo = page.locator('.fs-film')
    await expect(photo).toBeVisible({ timeout: 40000 })
    // 세로로 찍은 사진은 세로 비율 그대로이고, 가운데에 과일이 들어 있다.
    const { ratio, bright } = await photo.evaluate((canvas) => { const { width, height } = canvas, data = canvas.getContext('2d').getImageData(width * 0.2, height * 0.2, width * 0.6, height * 0.6).data; let lit = 0; for (let i = 0; i < data.length; i += 4) if (Math.max(data[i], data[i + 1], data[i + 2]) > 90) lit++; return { ratio: width / height, bright: lit / (data.length / 4) } })
    expect(ratio).toBeCloseTo(0.8, 2); expect(bright).toBeGreaterThan(0.12)
  })

  test('leaving gives the graphics back', async ({ page }) => {
    await open(page)
    const canvas = await page.locator('.fs-canvas').elementHandle()
    await page.locator('.session-home').click()
    await expect(page.locator('.game-card').first()).toBeVisible()
    await expect.poll(() => canvas.evaluate((node) => node.getContext('webgl2').isContextLost())).toBe(true)
  })

  test('without WebGL the game explains itself', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind.startsWith('webgl') ? null : original.call(this, kind, ...rest) }
    })
    await open(page)
    await expect(page.getByText('이 기기에서는 3D 화면을 열 수 없어요')).toBeVisible()
    await expect(page.locator('.fs-broken').getByRole('link', { name: '게임 목록으로' })).toBeVisible()
  })

  test('a lost graphics context comes back to the menu', async ({ page }) => {
    const errors = await open(page)
    await start(page)
    const lost = await page.evaluate(() => { const gl = document.querySelector('.fs-canvas').getContext('webgl2'), kit = gl?.getExtension('WEBGL_lose_context'); if (!kit) return false; kit.loseContext(); setTimeout(() => kit.restoreContext(), 200); return true })
    test.skip(!lost, '이 브라우저는 그래픽 끊김을 흉내 낼 수 없다')
    await expect(page.getByRole('button', { name: '시작', exact: true })).toBeVisible({ timeout: 30000 })
    await start(page)
    await expect(page.locator('.fs-time')).toBeVisible()
    expect(errors).toEqual([])
  })
})
