import { test, expect } from '@playwright/test'

const KEY = 'ian-tin-v1'
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY)

/** 시계를 멈춰 두고 직접 돌린다. 느린 기기에서도 감은 시간이 똑같다. */
async function open(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.clock.install()
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto('/game/fortress')
  await expect(page.locator('.ft-container')).toBeVisible({ timeout: 20000 })
  await freeze(page); await assembled(page)
  return errors
}
/** 무대는 프레임마다 나눠 굽는다. 진행 막대가 사라질 때까지 돌린다. */
const assembled = async (page) => { for (let i = 0; i < 80 && await page.locator('.ft-loading').count(); i++) await page.clock.runFor(200); await expect(page.locator('.ft-loading')).toHaveCount(0) }
const freeze = async (page) => page.clock.pauseAt(await page.evaluate(() => Date.now() + 800))
const box = (page) => page.locator('.ft-container')
const winder = (page) => page.locator('.ft-winder')
const hint = (page) => page.locator('.ft-container').evaluate((node) => node.querySelector('.ft-hint')?.textContent ?? '')
const health = (page, side) => page.locator('.ft-container').evaluate((node, i) => Number(node.querySelectorAll('[role="meter"]')[i]?.getAttribute('aria-valuenow') ?? 0), side)
async function begin(page, name = '혼자서 도전') {
  await page.getByRole('button', { name }).click(); await page.clock.runFor(50); await assembled(page)
  await page.clock.runFor(1300) // 장난감이 무대에 내려앉을 때까지
  await myTurn(page)
}
async function myTurn(page) {
  for (let i = 0; i < 160 && !await page.locator('[data-mine], [data-phase="result"]').count(); i++) await page.clock.runFor(250)
}
/** 태엽을 꾹 눌러 ms 동안 감고 놓는다. */
async function shoot(page, ms) {
  const { x, y, width, height } = await winder(page).boundingBox()
  await page.mouse.move(x + width / 2, y + height / 2); await page.mouse.down()
  await page.clock.runFor(ms)
  await page.mouse.up()
}
/** 진짜 시간으로 감아 쏜다. */
async function shootNow(page) { await page.keyboard.down(' '); await page.waitForTimeout(700); await page.keyboard.up(' ') }
/** 단추와 글이 모두 게임 화면 안에 있고 서로 가리지 않는지 본다. */
const misplaced = (page) => page.evaluate(() => {
  const host = document.querySelector('.ft-container').getBoundingClientRect()
  return [...document.querySelectorAll('.ft-container :is(button, a, h1, h2, .ft-head p, .ft-plate, .ft-hint:not([data-empty]), .ft-dial)')].flatMap((node) => {
    const r = node.getBoundingClientRect(), name = node.getAttribute('aria-label') ?? node.textContent.slice(0, 16)
    if (r.left < host.left - 1 || r.top < host.top - 1 || r.right > host.right + 1 || r.bottom > host.bottom + 1) return [`${name}: 화면 밖`]
    if (!node.matches('button, a')) return []
    if (r.width < 44 || r.height < 44) return [`${name}: ${Math.round(r.width)}x${Math.round(r.height)}`]
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return node.contains(top) || top?.contains(node) ? [] : [`${name}: ${top?.className}에 가림`]
  })
})

test.describe('tin fortress', () => {
  test.setTimeout(150000)

  test('everything fits and presses, in Korean and English', async ({ page }) => {
    const errors = await open(page)
    expect(await misplaced(page)).toEqual([])
    await begin(page); expect(await misplaced(page)).toEqual([])
    await page.evaluate(() => localStorage.setItem('ian-language', 'en')); await page.clock.resume(); await page.reload()
    await expect(box(page)).toBeVisible({ timeout: 20000 }); await freeze(page); await assembled(page)
    const hangul = () => box(page).evaluate((node) => [node.textContent, ...[...node.querySelectorAll('[aria-label], [title], [aria-valuetext]')].flatMap((one) => [one.getAttribute('aria-label'), one.title, one.getAttribute('aria-valuetext')])].filter((text) => /[가-힣]/.test(text ?? '')))
    expect(await hangul()).toEqual([]); expect(await misplaced(page)).toEqual([])
    await begin(page, 'Solo battle'); expect(await hangul()).toEqual([]); expect(await misplaced(page)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    expect(errors).toEqual([])
  })

  test('dragging the stage or the dial aims, a light touch does not fire, driving uses its budget', async ({ page }) => {
    await open(page); await begin(page)
    const dial = page.getByRole('slider', { name: '포신 각도' }), angle = () => dial.getAttribute('aria-valuenow').then(Number)
    expect(await angle()).toBe(45)
    const area = await page.locator('.ft-aim').boundingBox()
    await page.mouse.move(area.x + area.width * 0.6, area.y + area.height * 0.6); await page.mouse.down()
    await page.mouse.move(area.x + area.width * 0.2, area.y + area.height * 0.2, { steps: 4 }); await page.mouse.up(); await page.clock.runFor(60)
    expect(await angle()).toBeGreaterThan(55)
    const gauge = await dial.boundingBox()
    await page.mouse.move(gauge.x + gauge.width * 0.8, gauge.y + gauge.height * 0.7); await page.mouse.down(); await page.mouse.up(); await page.clock.runFor(60)
    expect(await angle()).toBeLessThan(35)
    await page.keyboard.press('ArrowUp'); await page.clock.runFor(60)
    const nudged = await angle(); expect(nudged).toBeLessThan(37)
    await shoot(page, 60); await page.clock.runFor(200)
    await expect(box(page)).toHaveAttribute('data-mine', 'true'); expect(await hint(page)).toContain('더 오래 눌러서')
    await page.getByRole('button', { name: '오른쪽으로 이동' }).hover(); await page.mouse.down(); await page.clock.runFor(1900); await page.mouse.up()
    expect(await hint(page)).toContain('다 풀렸어요')
  })

  test('shots teach the range until they hit, winning saves at once and offers the next rival', async ({ page }, info) => {
    test.skip(['compact', 'landscape'].includes(info.project.name), '한 판을 끝까지 두는 검사는 세 기기에서만 한다')
    test.setTimeout(300000)
    const errors = await open(page); await begin(page)
    // 가운데 언덕에 막히지 않게 포신을 높인다. 각도는 다음 차례에도 그대로 남는다.
    await page.keyboard.down('ArrowUp'); await page.clock.runFor(850); await page.keyboard.up('ArrowUp')
    let low = 300, high = 2150
    for (let turn = 0; turn < 20 && await page.locator('[data-phase="playing"]').count(); turn++) {
      const before = await health(page, 1), hold = Math.round((low + high) / 2)
      // 크게 터지는 것부터 쓴다. 다 쓰면 단추가 잠기고 기본 포탄으로 돌아온다.
      for (const key of ['5', '3', '4']) await page.keyboard.press(key)
      await page.clock.runFor(40); await shoot(page, hold)
      let said = ''
      for (let i = 0; i < 24 && !/짧|멀리|맞/.test(said) && await page.locator('[data-phase="playing"]').count(); i++) { await page.clock.runFor(250); said = await hint(page) }
      if (/짧/.test(said)) low = hold; else if (/멀리/.test(said)) high = hold
      if (high - low < 60) { low = Math.max(300, low - 160); high = Math.min(2150, high + 160) } // 바람이 바뀌었다
      if (/맞/.test(said)) expect(await health(page, 1)).toBeLessThan(before)
      if (await health(page, 1) === 0) { expect((await saved(page)).wins.duck).toBe(1); await page.clock.runFor(5000) } else await myTurn(page)
    }
    await expect(box(page)).toHaveAttribute('data-phase', 'result')
    // 아주 드물게 오리가 이길 수도 있다. 그때도 다시 할 수 있어야 한다.
    const won = (await saved(page)).wins.duck === 1
    await expect(page.getByRole('dialog')).toBeFocused(); expect(await misplaced(page)).toEqual([])
    await page.getByRole('button', { name: won ? '다음 상대: 비틀' : '다시 하기' }).click(); await myTurn(page)
    expect(await health(page, 0)).toBe(100)
    if (won) { expect((await saved(page)).rival).toBe('beetle'); await expect(page.locator('.ft-hud')).toContainText('블루 비틀') }
    expect(errors).toEqual([])
  })

  test('two players take turns, special shots run down, pausing drops the spring without firing', async ({ page }) => {
    const errors = await open(page, { [KEY]: '{"rival":7,"wins":"x"' }); await begin(page, '둘이서 대결')
    await page.getByRole('button', { name: /바나나 폭탄, 2발/ }).click(); await page.clock.runFor(60)
    await expect(page.getByRole('button', { name: /바나나 폭탄/ })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.down(' '); await page.clock.runFor(500); expect(await hint(page)).toContain('손을 떼면')
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    await page.clock.runFor(3000); await page.keyboard.up(' ')
    await page.getByRole('button', { name: '계속하기' }).click(); await page.clock.runFor(300)
    await expect(box(page)).toHaveAttribute('data-mine', 'true'); await expect(page.getByRole('button', { name: /바나나 폭탄, 2발/ })).toBeVisible()
    await page.keyboard.down(' '); await page.clock.runFor(900); await page.keyboard.up(' '); await page.clock.runFor(100)
    await expect(box(page)).not.toHaveAttribute('data-mine', 'true')
    await myTurn(page)
    await expect(box(page)).toHaveAttribute('data-turn', '1')
    await expect(page.getByRole('button', { name: /바나나 폭탄, 2발/ })).toBeVisible() // 비틀은 아직 쏘지 않았다
    await shoot(page, 900); await page.clock.runFor(100); await myTurn(page)
    await expect(page.getByRole('button', { name: /바나나 폭탄, 1발/ })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('one finger aims while another winds and fires', async ({ page }, info) => {
    test.skip(info.project.name !== 'android', '진짜 두 손가락 터치는 크롬 디버깅 통로로만 보낼 수 있다')
    await open(page); await begin(page)
    const area = await page.locator('.ft-aim').boundingBox(), key = await winder(page).boundingBox(), client = await page.context().newCDPSession(page)
    const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const aim = (up) => ({ x: area.x + area.width * 0.5, y: area.y + area.height * up, id: 1 }), hold = { x: key.x + key.width / 2, y: key.y + key.height / 2, id: 2 }
    await touch('touchStart', aim(0.7)); await touch('touchStart', aim(0.7), hold)
    await page.clock.runFor(700); await touch('touchMove', aim(0.3), hold); await page.clock.runFor(300)
    expect(Number(await page.getByRole('slider').getAttribute('aria-valuenow'))).toBeGreaterThan(48)
    expect(await hint(page)).toContain('손을 떼면')
    await touch('touchEnd'); await page.clock.runFor(100)
    await expect(box(page)).not.toHaveAttribute('data-mine', 'true')
  })

  test('buttons answer while another finger rests on the screen', async ({ page }, info) => {
    test.skip(info.project.name !== 'android', '진짜 두 손가락 터치는 크롬 디버깅 통로로만 보낼 수 있다')
    const errors = await open(page), client = await page.context().newCDPSession(page)
    const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    const middle = async (target) => { const r = await target.boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 2 } }
    const tapWithPalm = async (target) => { const area = await page.locator('.ft-stage').boundingBox(), palm = { x: area.x + 14, y: area.y + area.height * 0.3, id: 1 }, spot = await middle(target); await touch('touchStart', palm); await touch('touchStart', palm, spot); await touch('touchEnd'); await page.clock.runFor(60) }
    await tapWithPalm(page.getByRole('radio', { name: /비틀/ })); await expect(page.getByRole('radio', { name: /비틀/ })).toHaveAttribute('aria-checked', 'true')
    await tapWithPalm(page.locator('.ft-sound')); expect((await saved(page)).muted).toBe(true)
    await tapWithPalm(page.getByRole('button', { name: '혼자서 도전' })); await expect(box(page)).toHaveAttribute('data-phase', 'playing')
    await assembled(page); await page.clock.runFor(1300)
    await tapWithPalm(page.getByRole('button', { name: /구슬 소나기/ })); await expect(page.getByRole('button', { name: /구슬 소나기/ })).toHaveAttribute('aria-pressed', 'true')
    expect(errors).toEqual([])
  })

  test('starting in the very frame the stage appears still draws the control panel', async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/game/fortress')
    // 진행 막대가 사라진 바로 그 순간에 누른다. 여기서는 시계를 멈추지 않는다.
    await page.evaluate(() => new Promise((resolve) => {
      const look = () => {
        if (document.querySelector('.ft-loading') || !document.querySelector('.ft-actions')) return requestAnimationFrame(look)
        ;[...document.querySelectorAll('.ft-button')][0].click(); resolve()
      }
      look()
    }))
    await expect(box(page)).toHaveAttribute('data-mine', 'true', { timeout: 60000 }); await page.waitForTimeout(300)
    // 고른 포탄의 받침은 노란색이다. 판이 비어 있으면 청록이나 붉은 바탕이 나온다.
    const yellow = await page.evaluate(() => {
      const canvas = document.querySelector('.ft-canvas'), host = canvas.getBoundingClientRect(), slot = document.querySelector('.ft-tray button').getBoundingClientRect(), k = canvas.width / host.width, ctx = canvas.getContext('2d')
      const spots = [0.2, 0.5, 0.8].flatMap((x) => [0.18, 0.82].map((y) => ctx.getImageData(Math.round((slot.left - host.left + slot.width * x) * k), Math.round((slot.top - host.top + slot.height * y) * k), 1, 1).data))
      return spots.filter(([red, green, blue]) => red > green && green > blue + 50).length
    })
    expect(yellow).toBeGreaterThanOrEqual(4)
    await shootNow(page); await page.waitForTimeout(500)
    expect(errors).toEqual([])
  })

  test('letting go is judged finger by finger: pausing, changing direction, passing the turn', async ({ page }) => {
    const errors = await open(page); await begin(page, '둘이서 대결')
    // 손가락으로 감는 중에 일시정지해도 포탄 선반이 잠기지 않는다.
    const key = await winder(page).boundingBox()
    await page.mouse.move(key.x + key.width / 2, key.y + key.height / 2); await page.mouse.down(); await page.clock.runFor(500)
    await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await page.mouse.up()
    await page.getByRole('button', { name: '계속하기' }).click(); await page.clock.runFor(200)
    await page.getByRole('button', { name: /바나나 폭탄/ }).click(); await expect(page.getByRole('button', { name: /바나나 폭탄/ })).toHaveAttribute('aria-pressed', 'true')
    // 방향을 빠르게 바꾸면 나중 방향을 따른다. 앞 키를 떼도 서지 않는다.
    const angle = () => page.getByRole('slider').getAttribute('aria-valuenow').then(Number)
    await page.keyboard.down('ArrowDown'); await page.clock.runFor(60); await page.keyboard.down('ArrowUp'); await page.keyboard.up('ArrowDown')
    const low = await angle(); await page.clock.runFor(1100); await page.keyboard.up('ArrowUp'); expect(await angle()).toBeGreaterThan(low + 12)
    await page.keyboard.down('ArrowLeft'); await page.clock.runFor(60); await page.keyboard.down('ArrowRight'); await page.keyboard.up('ArrowLeft')
    await page.clock.runFor(1900); expect(await hint(page)).toContain('다 풀렸어요'); await page.keyboard.up('ArrowRight')
    // 앞사람이 무대에 손가락을 댄 채 차례가 넘어가도 뒷사람 포신은 그대로다.
    const area = await page.locator('.ft-aim').boundingBox()
    await page.mouse.move(area.x + area.width * 0.6, area.y + area.height * 0.3); await page.mouse.down()
    await page.keyboard.down(' '); await page.clock.runFor(700); await page.keyboard.up(' '); await page.clock.runFor(100); await myTurn(page)
    await expect(box(page)).toHaveAttribute('data-turn', '1')
    expect(await angle()).toBe(45); await page.mouse.move(area.x + area.width * 0.7, area.y + 90); await page.mouse.up(); await page.clock.runFor(100)
    expect(await angle()).toBe(45)
    expect(errors).toEqual([])
  })

  test('laptops, tablets and turning the screen mid-game keep every button reachable', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', '화면 크기를 직접 바꾸며 본다')
    const errors = await open(page), problems = [], sizes = [[1024, 768], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [1180, 820], [768, 1024], [690, 720], [844, 390], [390, 844], [568, 320]]
    const look = async (when) => { for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await page.waitForTimeout(80); await page.clock.runFor(300); await assembled(page); problems.push(...(await misplaced(page)).map((text) => `${width}x${height} ${when} ${text}`)) } }
    await look('메뉴'); await begin(page); await look('놀이')
    await expect(box(page)).toHaveAttribute('data-phase', 'playing')
    expect(problems).toEqual([]); expect(errors).toEqual([])
  })
})
