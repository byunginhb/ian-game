import { test, expect } from '@playwright/test'

const KEY = 'ian-number-squad-v1'
async function open(page, save, language = 'ko') {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(([key, value, lang]) => {
    if (sessionStorage.getItem('ns-seeded')) return
    sessionStorage.setItem('ns-seeded', '1'); localStorage.setItem('ian-language', lang)
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value)
  }, [KEY, save === undefined ? null : typeof save === 'string' ? save : JSON.stringify(save), language])
  await page.goto('/game/number-squad')
  await expect(page.locator('.ns-canvas')).toBeVisible({ timeout: 20000 })
  return errors
}
const robots = (page) => page.locator('.ns-count').first().getAttribute('aria-label').then((text) => Number(text.match(/\d+/)[0]))
/** 보이는 모든 단추가 화면 안에 있고 다른 것에 가리지 않았는지 본다. */
const blocked = (page) => page.evaluate(() => [...document.querySelectorAll('.ns-container button')].flatMap((button) => {
  const box = button.getBoundingClientRect(), name = button.getAttribute('aria-label') ?? button.textContent
  if (box.width < 3) return []
  if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) return [`${name}: 화면 밖`]
  if (box.width < 43.5 || box.height < 43.5) return [`${name}: ${Math.round(box.width)}x${Math.round(box.height)}`]
  const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
  return top && (button.contains(top) || top.contains(button)) ? [] : [`${name}: ${top?.className ?? '없음'}에 가림`]
}))

test.describe('number squad robot factory', () => {
  // GPU 없는 테스트 환경에서는 CPU로 그려 게임 시계가 느리게 흐른다.
  test.setTimeout(120000)

  test('only the first stage is open and options persist', async ({ page }) => {
    const errors = await open(page)
    await expect(page.getByRole('button', { name: '1탄 출동', exact: true })).toBeEnabled()
    await expect(page.getByRole('button', { name: '2탄 잠김', exact: true })).toBeDisabled()
    await page.getByRole('button', { name: '도전', exact: true }).click()
    await page.getByRole('button', { name: '소리', exact: true }).click()
    await page.reload(); await expect(page.locator('.ns-stages')).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('button', { name: '도전', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: '소리', exact: true })).toHaveAttribute('aria-pressed', 'false')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true)
    expect(errors).toEqual([])
  })

  test('an old save keeps its stars, nuts and paint, and a broken one still opens', async ({ page }) => {
    const errors = await open(page, { v: 1, stars: [3, 2, 1, 1, 1, 1], coins: 130, skins: ['basic', 'leaf'], skin: 'leaf', easy: false, sound: false })
    await expect(page.getByRole('button', { name: '7탄 출동', exact: true })).toBeEnabled()
    await expect(page.locator('.ns-gauges')).toContainText('130')
    await page.getByRole('button', { name: '도장실' }).click()
    const shop = page.getByRole('dialog', { name: '도장실' })
    await expect(shop.getByRole('button', { name: /숲 도장/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(shop.getByRole('button', { name: /황금 도금/ })).toBeDisabled()
    await shop.getByRole('button', { name: /산호 도장/ }).click()
    await expect(shop.getByRole('button', { name: /산호 도장/ })).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate((key) => { const save = JSON.parse(localStorage.getItem(key)); return [save.coins, save.skin] }, KEY)).toEqual([10, 'coral'])
    await page.keyboard.press('Escape')
    await expect(shop).toHaveCount(0)
    await page.evaluate((key) => localStorage.setItem(key, '{"stars":"x","coins":{},"skins":4}'), KEY)
    await page.reload(); await expect(page.locator('.ns-stages')).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('button', { name: '1탄 출동', exact: true })).toBeEnabled()
    expect(errors).toEqual([])
  })

  test('the first machine builds robots, the brake works and the run can be left', async ({ page }) => {
    const errors = await open(page)
    await page.getByRole('button', { name: '1탄 출동', exact: true }).click()
    expect(await robots(page)).toBe(1)
    const brake = page.getByRole('button', { name: /브레이크/ })
    await page.keyboard.down('Space')
    await expect(brake).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.up('Space')
    await expect(brake).toHaveAttribute('aria-pressed', 'false')
    expect(await blocked(page)).toEqual([])
    await page.keyboard.down('ArrowRight')
    // 1탄의 첫 문은 항상 더하기라 어느 쪽을 지나도 로봇이 늘어난다.
    await expect.poll(() => robots(page), { timeout: 80000 }).toBeGreaterThan(1)
    await page.keyboard.up('ArrowRight')
    await expect(page.locator('.ns-lamps i').first()).toHaveClass(/is-(good|bad)/)
    await page.getByRole('button', { name: '탄 고르기' }).click()
    await expect(page.getByRole('button', { name: '1탄 출동', exact: true })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('Space presses the focused button, and turning the screen while paused keeps the picture', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: '1탄 출동', exact: true }).click()
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    const { width, height } = page.viewportSize()
    await page.setViewportSize({ width: height, height: width })
    await page.waitForTimeout(1200)
    // 정지 창과 글자를 걷어 내고 찍는다. 빈 캔버스는 한 가지 색이라 그림 파일이 아주 작다.
    const style = await page.addStyleTag({ content: '.session-pause, .ns-play { visibility: hidden !important }' })
    expect((await page.locator('.ns-stage-host').screenshot()).length).toBeGreaterThan(40000)
    await style.evaluate((node) => node.remove())
    await page.setViewportSize({ width, height })
    const resume = page.getByRole('button', { name: '계속하기' })
    await resume.focus(); await page.keyboard.press('Space')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: '탄 고르기' }).focus(); await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: '1탄 출동', exact: true })).toBeVisible()
  })

  test('buttons work while another finger rests on the screen', async ({ page }, info) => {
    test.skip(info.project.name !== 'android', '진짜 여러 손가락은 크롬 터치로만 보낼 수 있다')
    await open(page)
    await page.getByRole('button', { name: '1탄 출동', exact: true }).click()
    const client = await page.context().newCDPSession(page), touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const box = await page.getByRole('button', { name: '탄 고르기' }).boundingBox(), rest = { x: 200, y: 420, id: 1 }
    await touch('touchStart', rest); await touch('touchStart', rest, { x: box.x + 20, y: box.y + 20, id: 2 }); await touch('touchEnd')
    await expect(page.getByRole('button', { name: '1탄 출동', exact: true })).toBeVisible()
  })

  test('English has no Korean left and every button can be pressed', async ({ page }) => {
    const errors = await open(page, { stars: Array(15).fill(2), coins: 90 }, 'en')
    const hangul = () => page.locator('.ns-container').evaluate((node) => [node.textContent, ...[...node.querySelectorAll('[aria-label], [title]')].flatMap((one) => [one.getAttribute('aria-label'), one.getAttribute('title')])].filter((text) => /[가-힣]/.test(text ?? '')))
    expect(await blocked(page)).toEqual([]); expect(await hangul()).toEqual([])
    for (const name of ['Paint', 'How to']) {
      await page.getByRole('button', { name, exact: true }).click()
      await expect(page.getByRole('dialog')).toBeVisible(); expect(await hangul()).toEqual([])
      await page.getByRole('button', { name: 'Close' }).click()
    }
    await page.getByRole('button', { name: 'Start stage 16', exact: true }).click()
    expect(await blocked(page)).toEqual([]); expect(await hangul()).toEqual([])
    expect(errors).toEqual([])
  })

  test('every button stays reachable on laptops and tablets', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', '화면 크기를 직접 바꾸며 본다')
    await open(page, { stars: Array(12).fill(3) })
    const problems = []
    for (const [width, height] of [[1024, 768], [1280, 720], [1366, 768], [1920, 1080], [1180, 820], [768, 1024], [690, 720], [320, 568], [844, 390], [667, 375]]) {
      await page.setViewportSize({ width, height })
      await expect.poll(async () => (await blocked(page)).map((text) => `${width}x${height} ${text}`), { timeout: 5000 }).toEqual([]).catch(async () => problems.push(...(await blocked(page)).map((text) => `${width}x${height} ${text}`)))
    }
    expect(problems).toEqual([])
  })
})
