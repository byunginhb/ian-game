import { test, expect } from '@playwright/test'

const KEY = 'ian-noir-v1'
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)
async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/monster-defense')
  await expect(page.locator('.md-container')).toBeVisible({ timeout: 15000 })
  return errors
}
/** 글과 단추가 놀이 화면 밖으로 나가거나 제 칸을 넘치지 않는지 본다. */
const spilled = (page) => page.evaluate(() => {
  const box = document.querySelector('.md-container').getBoundingClientRect()
  return [...document.querySelectorAll('.md-container :is(button, a, h1, h2, p, img)')].filter((node) => { const r = node.getBoundingClientRect(); return r.width > 1 && (r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1 || r.right > box.right + 1 || (node.matches('button') && node.scrollWidth > node.clientWidth + 1)) }).map((node) => node.className + node.textContent.slice(0, 20))
})
const small = (page) => page.evaluate(() => [...document.querySelectorAll('.md-container button, .md-container a')].filter((node) => { const r = node.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5 }).map((node) => node.ariaLabel || node.textContent))
const start = async (page) => { await page.getByRole('button', { name: '수비 시작' }).click(); await page.locator('.md-card').click(); await expect(page.locator('.md-card')).toHaveCount(0) }
const gold = async (page) => Number((await page.locator('.md-gold').textContent()).replace(/\D/g, ''))

test.describe('shadow film defense', () => {
  test.setTimeout(90000)

  test('every screen fits, buttons are finger-sized and English leaves no Korean', async ({ page }) => {
    const errors = await open(page, { 'ian-language': 'en', [KEY]: { best: 17, reel: 3 } })
    const check = async () => {
      expect(await spilled(page)).toEqual([]); expect(await small(page)).toEqual([])
      expect(await page.locator('.md-container').evaluate((node) => [node.textContent, ...[...node.querySelectorAll('[aria-label]')].map((one) => one.ariaLabel)].filter((text) => /[가-힣]/.test(text)))).toEqual([])
    }
    await check()
    await page.getByRole('button', { name: 'Reel 1' }).click()
    await page.getByRole('button', { name: 'Defend' }).click()
    await expect(page.locator('.md-card')).toContainText('Blobby'); await check()
    await page.locator('.md-card').click()
    await page.getByRole('button', { name: 'Right middle: Empty' }).click(); await check()
    await page.locator('.md-ware').first().click(); await check()
    await page.getByRole('button', { name: 'Close weapon menu' }).click(); await check()
    await page.getByRole('button', { name: 'Sound' }).click()
    expect((await saved(page)).muted).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    expect(errors).toEqual([])
  })

  test('weapons can be bought, strengthened and removed with honest prices', async ({ page }) => {
    const errors = await open(page)
    await start(page)
    expect(await gold(page)).toBe(150)
    await page.locator('.md-slot').nth(4).click()
    await expect(page.locator('.md-ware').last()).toBeDisabled()
    await page.locator('.md-ware', { hasText: '화살탑' }).click()
    await expect(page.locator('.md-slot-filled')).toHaveCount(1); expect(await gold(page)).toBe(100)
    await page.getByRole('button', { name: '더 세게' }).click()
    expect(await gold(page)).toBe(60)
    await expect(page.locator('.md-tracks .is-on')).toHaveCount(1)
    await page.getByRole('button', { name: '내리기' }).click()
    await expect(page.locator('.md-slot-filled')).toHaveCount(0); expect(await gold(page)).toBe(115)
    await page.getByRole('button', { name: '등불 밝히기' }).click()
    expect(await gold(page)).toBe(45)
    expect(errors).toEqual([])
  })

  test('dragging aims the lamp, a second finger cannot steal it and the page never scrolls', async ({ page }) => {
    await open(page)
    await start(page)
    const field = page.locator('.md-field'), box = await field.boundingBox()
    // 등불이 비추는 쪽은 밝다: 왼쪽 아래와 오른쪽 아래의 밝기를 잰다.
    const tilt = () => page.locator('.md-screen canvas').evaluate((canvas) => { const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height, sum = (x) => { const { data } = ctx.getImageData(x, h * 0.5, w * 0.16, h * 0.2); let all = 0; for (let i = 0; i < data.length; i += 4) all += data[i]; return all }; return sum(w * 0.76) - sum(w * 0.08) })
    const touch = (type, id, x, y) => field.evaluate((node, [name, pointerId, clientX, clientY]) => node.dispatchEvent(new PointerEvent(name, { pointerId, clientX, clientY, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: pointerId === 7 })), [type, id, x, y])
    await field.evaluate((node) => { node.setPointerCapture = () => {} })
    await touch('pointerdown', 8, box.x + box.width * 0.06, box.y + box.height * 0.7)
    await expect.poll(tilt, { timeout: 15000 }).toBeLessThan(0)
    await touch('pointermove', 9, box.x + box.width * 0.94, box.y + box.height * 0.7)
    await page.waitForTimeout(500); expect(await tilt()).toBeLessThan(0)
    await touch('pointermove', 8, box.x + box.width * 0.94, box.y + box.height * 0.7)
    await expect.poll(tilt, { timeout: 15000 }).toBeGreaterThan(0)
    await touch('pointercancel', 8, 0, 0)
    expect(await field.evaluate((node) => { const event = new Event('touchmove', { bubbles: true, cancelable: true }); node.dispatchEvent(event); return event.defaultPrevented })).toBe(true)
  })

  test('a second finger can build and set off the flash while the first one holds the lamp', async ({ page }, info) => {
    test.skip(info.project.name !== 'android', '진짜 두 손가락 터치는 크롬 휴대폰에서만 보낼 수 있다')
    test.setTimeout(150000)
    await page.clock.install()
    await open(page, { monsterDefenseH_highWave: '17', [KEY]: { speed: 3 } })
    // 옛 기록만큼 막이 열려 있다
    await expect(page.locator('.md-reels button:enabled')).toHaveCount(4)
    // 느린 컴퓨터에서 놀이가 먼저 흘러가지 않게 시계를 세우고 직접 돌린다
    await page.clock.pauseAt(Date.now() + 3600000)
    await page.getByRole('button', { name: '수비 시작' }).tap(); await page.locator('.md-card').tap(); await page.clock.runFor(200)
    const client = await page.context().newCDPSession(page)
    const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const box = await page.locator('.md-field').boundingBox(), hold = { x: box.x + box.width * 0.86, y: box.y + box.height * 0.86, id: 1 }
    const press = async (locator) => { const at = await locator.boundingBox(), point = { x: at.x + at.width / 2, y: at.y + at.height / 2, id: 2 }; await touch('touchStart', hold, point); await touch('touchEnd', point); await page.clock.runFor(50) }
    await touch('touchStart', hold)
    for (const [i, name] of ['번개탑', '화살탑', '화살탑', '대포탑', '화살탑', '번개탑'].entries()) {
      await press(page.locator('.md-slot').nth(i)); await press(page.locator('.md-ware', { hasText: name }))
      await expect(page.locator('.md-slot-filled')).toHaveCount(i + 1)
      // 한 번 누르면 꼭 한 번만 오른다
      for (const [n, track] of ['더 세게', '더 빠르게', '더 세게'].entries()) { await press(page.getByRole('button', { name: track })); await expect(page.locator('.md-tracks .is-on')).toHaveCount(n + 1) }
    }
    await press(page.getByRole('button', { name: '무기 메뉴 닫기' }))
    const flash = page.locator('.md-flash')
    // 장면이 바뀌면 단추가 잠깐 사라지므로 한 번에 읽는다
    for (let i = 0; i < 80 && !await page.evaluate(() => document.querySelector('.md-flash:enabled')); i++) await page.clock.runFor(700)
    await expect(flash, await page.locator('.md-hud').textContent()).toBeEnabled()
    await press(flash)
    await expect(flash).toBeDisabled()
    await expect(flash).not.toContainText('100%')
    await touch('touchEnd', hold)
  })

  test('sliding off a button cancels it', async ({ page }) => {
    await open(page); await start(page)
    const box = await page.locator('.md-slot').nth(4).boundingBox()
    await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down(); await page.mouse.move(box.x + 20, box.y - 90); await page.mouse.up()
    await expect(page.locator('.md-ware')).toHaveCount(0)
    await page.locator('.md-slot').nth(4).click()
    await expect(page.locator('.md-ware')).toHaveCount(4)
  })

  test('the keyboard can play, and pausing freezes the countdown', async ({ page }) => {
    await page.clock.install()
    await open(page)
    await page.getByRole('button', { name: '수비 시작' }).click()
    await page.clock.runFor(300)
    await page.keyboard.press('4')
    await page.locator('.md-ware').first().focus(); await page.keyboard.press('Enter')
    await expect(page.locator('.md-slot-filled')).toHaveCount(1)
    await page.locator('.game-content').focus(); await page.keyboard.press('Escape')
    await expect(page.locator('.md-caption')).toContainText('초 뒤에')
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    const words = await page.locator('.md-caption').textContent()
    await page.clock.runFor(9000)
    await expect(page.locator('.md-caption')).toHaveText(words)
    await page.getByRole('button', { name: '계속하기' }).click()
    await page.keyboard.press('Enter')
    await page.clock.runFor(400)
    await expect(page.locator('.md-caption')).toContainText('문질러')
    expect((await saved(page)).best).toBe(1)
  })

  test('the old record carries over, defeat is saved and can be retried', async ({ page }, info) => {
    test.skip(!['desktop', 'compact'].includes(info.project.name), '긴 판은 두 화면에서만 본다')
    await page.clock.install()
    const errors = await open(page, { monsterDefenseH_highWave: '2', [KEY]: '{"reel":"x"' })
    await expect(page.locator('.md-best')).toContainText('제2장면')
    await page.getByRole('button', { name: '수비 시작' }).click()
    await page.getByRole('button', { name: /게임 속도 1배/ }).click(); await page.getByRole('button', { name: /게임 속도 2배/ }).click()
    for (let i = 0; i < 90 && await page.locator('[data-phase="over"]').count() === 0; i++) await page.clock.runFor(1000)
    await expect(page.locator('.md-card')).toContainText('등불이 꺼졌어요')
    expect(await spilled(page)).toEqual([])
    expect((await saved(page)).best).toBeGreaterThan(2)
    await page.getByRole('button', { name: '다시 수비' }).click()
    await expect(page.locator('.md-scene-no')).toHaveText('제1장면'); expect(await gold(page)).toBe(150)
    expect(errors).toEqual([])
  })
})
