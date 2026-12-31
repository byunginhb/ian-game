import { test, expect } from '@playwright/test'

async function startSong(page, mode = '아이') {
  await page.goto('/game/rhythm-party')
  await page.getByRole('button', { name: new RegExp(`^${mode}`) }).click()
  await expect(page.locator('.rp-song')).toHaveCount(14)
  await page.getByRole('button', { name: /When the Saints/ }).click()
  await expect(page.locator('.rp-pad')).toHaveCount(5)
}

// GPU 없는 테스트 환경은 공연장을 CPU로 그려 느리다. 검사 내용이 아니라 기다리는 시간만 늘린다.
test.beforeEach(() => test.setTimeout(120000))

const score = (page) => page.locator('.rp-hud-score strong').textContent().then((text) => Number(text.replace(/,/g, '')))

test('C V B N M keys play the lanes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard layout is for PC')
  await startSong(page)
  await page.keyboard.down('c')
  await expect(page.locator('.rp-lane').first()).toHaveClass(/is-down/)
  await page.keyboard.up('c')
  for (let i = 0; i < 60 && (await score(page)) === 0; i++) {
    for (const key of ['c', 'v', 'b', 'n', 'm']) await page.keyboard.press(key)
    await page.waitForTimeout(40)
  }
  expect(await score(page)).toBeGreaterThan(0)
})

test('rapid taps on the pads never zoom, scroll or select text', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only')
  await startSong(page)
  const pads = page.locator('.rp-pad')
  const boxes = await Promise.all([0, 1, 2, 3, 4].map((i) => pads.nth(i).boundingBox()))
  for (const end = Date.now() + 12000; Date.now() < end && (await score(page)) === 0;) {
    for (const box of boxes) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  }
  // Double taps on the highway and pads must not zoom either.
  const highway = await page.locator('.rp-highway').boundingBox()
  for (let i = 0; i < 6; i++) await page.touchscreen.tap(highway.x + highway.width / 2, highway.y + highway.height / 2)
  expect(await score(page)).toBeGreaterThan(0)
  const state = await page.evaluate(() => ({ scale: visualViewport.scale, scrollY, selected: getSelection().toString(), touchAction: getComputedStyle(document.querySelector('.rp-stage')).touchAction }))
  expect(state).toEqual({ scale: 1, scrollY: 0, selected: '', touchAction: 'none' })
})

test('finishing a song saves a record and returns to the list', async ({ page, isMobile }) => {
  test.skip(isMobile, 'one run is enough')
  await page.setViewportSize({ width: 480, height: 600 })
  await page.clock.install()
  await startSong(page, '어른')
  await page.clock.runFor(90000)
  await expect(page.getByRole('button', { name: '한 번 더' })).toBeVisible()
  await page.getByRole('button', { name: '다른 노래' }).click()
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ian-rhythm-best-v1'))))).toEqual(['adult:saints'])
})

test('kid mode stops at a missed note until its pad is pressed', async ({ page }) => {
  await startSong(page)
  const target = page.locator('.rp-pad.is-target')
  await expect(target).toHaveCount(1, { timeout: 8000 })
  await expect(page.locator('.rp-wait')).toBeVisible()
  const frozen = await page.locator('.rp-note').first().getAttribute('style')
  await page.waitForTimeout(500)
  expect(await page.locator('.rp-note').first().getAttribute('style')).toBe(frozen)
  const wrong = page.locator('.rp-pad:not(.is-target)').first()
  await wrong.dispatchEvent('pointerdown')
  await expect(target).toHaveCount(1)
  await target.dispatchEvent('pointerdown')
  await expect.poll(() => score(page)).toBeGreaterThan(0)
  await expect(page.locator('.rp-feedback')).toHaveText(/최고|좋아|잘했어/)
})

test('menu, play and result screens fill the screen below the toolbar', async ({ page }) => {
  await page.goto('/game/rhythm-party')
  const fits = () => page.evaluate(() => {
    const box = document.querySelector('.rp-container').getBoundingClientRect()
    const toolbar = document.querySelector('.session-toolbar').getBoundingClientRect()
    return Math.abs(box.top - toolbar.bottom) < 2 && Math.abs(box.bottom - innerHeight) < 2
  })
  await expect(page.locator('.rp-song').first()).toBeVisible()
  await expect.poll(fits).toBe(true)
  await page.locator('.rp-song').last().scrollIntoViewIfNeeded()
  await expect(page.locator('.rp-song').last()).toBeInViewport()
  await page.getByRole('button', { name: /When the Saints/ }).click()
  await expect.poll(fits).toBe(true)
  await expect(page.locator('.rp-pad').first()).toBeInViewport()
})

async function pressUntilHold(page) {
  const keys = ['c', 'v', 'b', 'n', 'm']
  for (let i = 0; i < 8; i++) {
    const target = page.locator('.rp-pad.is-target')
    await expect(target).toHaveCount(1, { timeout: 8000 })
    const key = keys[await target.evaluate((pad) => [...pad.parentNode.children].indexOf(pad))]
    await page.keyboard.down(key)
    if (await page.locator('.rp-note.is-holding').count()) return key
    await page.keyboard.up(key)
  }
  throw new Error('홀드 노트를 찾지 못함')
}

test('hold notes reward keeping the key down and warn when let go early', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard holds are enough; pads share the same release path')
  await startSong(page)
  let key = await pressUntilHold(page)
  await expect(page.locator('.rp-tail.is-holding')).toHaveCount(1)
  await expect(page.locator('.rp-feedback')).toHaveText('끝까지!', { timeout: 6000 })
  await page.keyboard.up(key)
  await page.getByRole('button', { name: '그만' }).click()
  await page.getByRole('button', { name: /When the Saints/ }).click()
  key = await pressUntilHold(page)
  await page.keyboard.up(key)
  await expect(page.locator('.rp-feedback')).toHaveText('더 길게!')
  await expect(page.locator('.rp-tail.is-holding')).toHaveCount(0)
})

test('original Taco video controls the chart clock and the result screen', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    window.videoTime = 0
    window.videoState = -1
    window.YT = {
      Player: class {
        constructor(target, options) {
          target.dataset.videoId = options.videoId
          target.dataset.captions = options.playerVars.cc_load_policy
          queueMicrotask(() => options.events.onReady({ target: this }))
        }
        playVideo() { window.videoState = 1 }
        getPlayerState() { return window.videoState }
        getCurrentTime() { return window.videoTime }
        destroy() { window.videoDestroyed = true }
      },
    }
  })
  await page.goto('/game/rhythm-party')
  await page.getByRole('button', { name: /^아이/ }).click()
  await page.getByRole('button', { name: /It's Raining Tacos/ }).click()
  await expect(page.locator('[data-video-id="npjF032TDDQ"]')).toHaveAttribute('data-captions', '1')
  await expect(page.locator('.rp-lyrics')).toContainText("It's raining tacos!")
  await expect(page.locator('.rp-taco-rain:visible')).toHaveCount(isMobile ? 0 : 2)
  await page.evaluate(() => { window.videoTime = 20 })
  await expect(page.locator('.rp-feedback')).toHaveText('놓쳤어')
  await expect(page.locator('.rp-pad.is-target')).toHaveCount(0)
  await page.evaluate(() => { window.videoTime = 93 })
  await expect(page.getByRole('button', { name: '한 번 더' })).toBeHidden()
  await page.evaluate(() => { window.videoState = 0 })
  await expect(page.getByRole('button', { name: '한 번 더' })).toBeVisible()
  expect(await page.evaluate(() => window.videoDestroyed)).toBe(true)
})

/** 음표가 판정선에 닿는 순간 건반을 눌러 콤보를 쌓는다. */
const autoplay = (page) => page.evaluate(() => {
  const codes = ['KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'], send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code[3] }))
  window.bot = setInterval(() => {
    const line = document.querySelector('.rp-hit-line')?.getBoundingClientRect().top
    const note = [...document.querySelectorAll('.rp-note:not(.is-holding):not(.is-miss)')].find((one) => one.getBoundingClientRect().top > line - 8)
    if (!note) return
    const code = codes[Math.round(parseFloat(note.style.left) / 20)]
    send('keydown', code); setTimeout(() => send('keyup', code), 60)
  }, 15)
})

test('two fingers play two lanes, and a tap just above a pad still counts', async ({ page }) => {
  await startSong(page)
  await expect(page.locator('.rp-pad.is-target')).toHaveCount(1, { timeout: 8000 })
  const down = page.locator('.rp-lane.is-down')
  await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.rp-pad')].map((pad) => pad.getBoundingClientRect())
    const send = (type, id, x, y) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, bubbles: true, cancelable: true }))
    window.finger = (type, id, lane, above) => send(type, id, boxes[lane].left + boxes[lane].width / 2, boxes[lane].top + (above ? -24 : 20))
    window.finger('pointerdown', 11, 1, false); window.finger('pointerdown', 12, 3, true)
  })
  await expect(down).toHaveCount(2)
  await page.evaluate(() => window.finger('pointerup', 11, 1, false))
  await expect(down).toHaveCount(1)
  await page.evaluate(() => window.finger('pointercancel', 12, 3, true))
  await expect(down).toHaveCount(0)
})

test('a growing combo shows on the big screen and nothing spills off the page', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await startSong(page)
  await autoplay(page)
  await expect.poll(() => page.locator('.rp-led-combo b').textContent().then(Number, () => 0), { timeout: 25000 }).toBeGreaterThan(4)
  const spilled = await page.evaluate(() => [...document.querySelectorAll('.rp-pad, .rp-quit, .rp-led, .rp-led-combo, .rp-hud-score')].filter((node) => { const box = node.getBoundingClientRect(); return box.left < -1 || box.right > innerWidth + 1 || box.top < 0 || box.bottom > innerHeight + 1 }).map((node) => node.className))
  expect(spilled).toEqual([])
  expect(errors).toEqual([])
})

test('pausing freezes the song and English screens have no Korean', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ian-language', 'en'))
  await page.goto('/game/rhythm-party')
  const korean = () => page.locator('.rp-container').evaluate((node) => [node.textContent, ...[...node.querySelectorAll('[aria-label]')].map((one) => one.getAttribute('aria-label'))].filter((text) => /[가-힣]/.test(text)))
  await expect(page.locator('.rp-song')).toHaveCount(14)
  expect(await korean()).toEqual([])
  await page.getByRole('button', { name: /When the Saints/ }).click()
  await expect(page.locator('.rp-note').first()).toBeAttached({ timeout: 10000 })
  expect(await korean()).toEqual([])
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const still = await page.locator('.rp-beats').getAttribute('style')
  await page.waitForTimeout(400)
  expect(await page.locator('.rp-beats').getAttribute('style')).toBe(still)
})
