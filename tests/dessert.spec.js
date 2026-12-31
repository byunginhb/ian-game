import { test, expect } from '@playwright/test'

test.beforeEach(() => { test.setTimeout(90000) })

async function battle(page, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value) }, entries)
  await page.goto('/game/conquest')
  await page.locator('.ct-audience-card').first().click()
  await page.locator('.ct-go').click()
  await expect(page.locator('.ct-land-ours').first()).toBeAttached()
  return errors
}
const centre = (land) => land.locator('.ct-troop-count').evaluate((node) => { const box = node.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 } })
/** 단추와 글이 화면 밖으로 나가거나 서로 가리지 않는지 본다. */
const hidden = (page) => page.evaluate(() => [...document.querySelectorAll('.ct-container button, .ct-container summary')].flatMap((node) => {
  const box = node.getBoundingClientRect()
  if (!box.width || node.closest('[inert]') || (document.querySelector('.ct-level-picker[open]') && !node.closest('.ct-level-picker')) || (node.closest('.ct-level-popover') && !node.closest('details').open)) return []
  const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2), name = node.getAttribute('aria-label') ?? node.textContent
  return box.x < -1 || box.y < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 || box.width < 44 || box.height < 44 || !node.contains(top) ? [name] : []
}))
const fits = (page) => page.evaluate(() => { const shop = document.querySelector('.ct-shop'); return document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1 && (!shop || shop.scrollHeight <= shop.clientHeight + 1) })

test('every screen fits without scrolling and speaks English', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ian-language', 'en'))
  const hangul = () => page.locator('.ct-container').evaluate((node) => [node.innerText, ...[...node.querySelectorAll('[aria-label], img')].map((one) => one.getAttribute('aria-label') ?? one.alt)].filter((text) => /[가-힣]/.test(text)))
  await page.goto('/game/conquest')
  await expect(page.locator('.ct-audience-card')).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  const look = async () => { expect(await fits(page)).toBe(true); expect(await hidden(page)).toEqual([]); expect(await hangul()).toEqual([]) }
  await look()
  await page.getByRole('button', { name: 'Kids mode' }).click(); await look()
  await page.locator('.ct-level-picker summary').click(); await expect(page.locator('.ct-level-popover')).toBeVisible(); await look()
  await page.keyboard.press('Escape'); await expect(page.locator('.ct-level-popover')).toBeHidden()
  await page.getByRole('button', { name: 'Play stage 1' }).click()
  await expect(page.locator('.ct-land')).toHaveCount(12); await look()
  await page.getByRole('button', { name: 'How to play' }).click(); await expect(page.locator('.ct-guide')).toBeVisible(); expect(await hangul()).toEqual([])
  await expect(page.getByRole('button', { name: 'Got it' })).toBeInViewport({ ratio: 1 })
})

test('dragging from an empty cake says why right by the finger, then works once troops gather', async ({ page }) => {
  await page.clock.install()
  const errors = await battle(page), ours = page.locator('.ct-land-ours').first(), other = page.locator('.ct-land[data-owner="-1"]').first()
  await page.clock.pauseAt(new Date(Date.now() + 60000))
  const from = await centre(ours), to = await centre(other)
  const drag = async () => { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 5 }) }
  await drag()
  await expect(ours).toHaveClass(/ct-land-selected/); await expect(other).toHaveClass(/ct-land-target/)
  await page.mouse.up()
  await expect(ours).toHaveAttribute('data-troops', '0'); await expect(page.locator('.ct-fleet[data-owner="0"]')).toHaveCount(1)
  await drag()
  const bubble = page.locator('.ct-bubble[data-show]')
  await expect(bubble).toHaveText('군사가 모이는 중!')
  const box = await bubble.boundingBox()
  expect(Math.abs(box.y + box.height / 2 - from.y)).toBeLessThan(170)
  await expect(page.locator('.ct-land-target')).toHaveCount(0)
  await page.mouse.up()
  await expect(page.locator('.ct-fleet[data-owner="0"]')).toHaveCount(1)
  await page.clock.runFor(2500)
  await drag(); await page.mouse.up()
  await expect(page.locator('.ct-fleet[data-owner="0"]')).toHaveCount(2)
  expect(errors).toEqual([])
})

/** 섬 자리의 캔버스에 케이크 대신 바다만 보이는 섬의 번호. 영웅과 숫자판이 있는 곳은 빼고 본다. */
const missing = (page) => page.evaluate(() => {
  const canvas = document.querySelector('.ct-canvas'), host = canvas.getBoundingClientRect(), svg = document.querySelector('.ct-board'), matrix = svg.getScreenCTM(), pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), zoom = canvas.width / host.width
  return [...document.querySelectorAll('.ct-land')].flatMap((land) => {
    const path = land.querySelector('.ct-island'), box = path.getBBox(), badge = land.querySelector('g').transform.baseVal.getItem(0).matrix
    let cake = 0, all = 0
    for (let x = box.x + 6; x < box.x + box.width; x += 9) for (let y = box.y + 6; y < box.y + box.height; y += 9) {
      if ((Math.abs(x - badge.e) < 40 && y > badge.f - 74 && y < badge.f + 48) || ![[-9, 0], [9, 0], [0, -9], [0, 9]].every(([dx, dy]) => path.isPointInFill(new DOMPoint(x + dx, y + dy)))) continue
      const at = new DOMPoint(x, y).matrixTransform(matrix), i = (Math.round((at.y - host.top) * zoom) * canvas.width + Math.round((at.x - host.left) * zoom)) * 4
      all++; if (Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]) > 100) cake++
    }
    return all >= 4 && cake < all * 0.6 ? [land.dataset.land] : []
  })
})

test('rotating the screen keeps every cake on the sea and the drag on the right cakes', async ({ page }) => {
  const errors = await battle(page), size = page.viewportSize()
  await expect.poll(() => missing(page), { timeout: 20000 }).toEqual([])
  const id = await page.locator('.ct-land-ours').first().getAttribute('data-land')
  await page.setViewportSize({ width: size.height, height: size.width })
  await page.waitForTimeout(600)
  expect(await missing(page)).toEqual([])
  expect(await fits(page)).toBe(true)
  const ours = page.locator(`[data-land="${id}"]`), to = await centre(page.locator('.ct-land[data-owner="-1"]').first()), from = await centre(ours)
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up()
  await expect(page.locator('.ct-fleet[data-owner="0"]')).toHaveCount(1)
  await page.setViewportSize(size); await page.waitForTimeout(600)
  expect(await missing(page)).toEqual([])
  expect(errors).toEqual([])
})

test('choosing a cake is announced, never resizes the map and never hides a cake', async ({ page }) => {
  await battle(page)
  await expect.poll(() => missing(page), { timeout: 20000 }).toEqual([])
  const zoom = () => page.locator('.ct-board').evaluate((svg) => svg.getScreenCTM().a), before = await zoom(), ours = page.locator('.ct-land-ours').first(), at = await centre(ours)
  await expect(ours).toHaveAttribute('aria-pressed', 'false')
  await page.mouse.click(at.x, at.y)
  await expect(ours).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.ct-map-notice')).toContainText('도착할 케이크')
  await page.waitForTimeout(400)
  expect(await zoom()).toBe(before)
  await page.keyboard.press('Escape')
})

test('losing the cake in the middle of a drag clears the drag and says so', async ({ page }) => {
  // 적이 곧바로 총공격하는 판을 만들려고 시작 숫자만 바꾼다.
  let changed = false
  await page.route('**/src/lib/conquest.js*', async (route) => {
    changed = true
    const response = await route.fetch(), text = await response.text()
    await route.fulfill({ response, body: text.replace(/playerStart: 62 - number/, 'playerStart: 2').replace(/enemyStart: 11 \+ number/, 'enemyStart: 140').replace(/neutralStart: 4 \+ Math.floor\(number \* .75\)/, 'neutralStart: 149').replace(/aiInterval: 6.2 - number \* .205/, 'aiInterval: .3').replace(/grace: 8.5 - number \* .3/, 'grace: 3') })
  })
  await battle(page)
  test.skip(!changed, '배포용 빌드에서는 소스 파일을 바꿔 줄 수 없다')
  const ours = page.locator('.ct-land-ours').first(), id = await ours.getAttribute('data-land'), from = await centre(ours)
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x + 30, from.y - 50, { steps: 4 })
  await expect(page.locator(`[data-land="${id}"]`)).not.toHaveAttribute('data-owner', '0', { timeout: 60000 })
  await expect(page.locator('.ct-bubble')).toHaveText('케이크를 빼앗겼어요!')
  await expect(page.locator('.ct-land-selected, .ct-land-target')).toHaveCount(0)
  await page.mouse.move(from.x + 40, from.y - 60)
  await expect(page.locator('.ct-land-selected, .ct-land-target')).toHaveCount(0)
  await page.mouse.up()
  // 결과 창은 다 올라온 뒤에야 단추가 열린다.
  await expect(page.locator('.ct-result .ct-primary')).toBeFocused({ timeout: 20000 })
})

test('buttons work while another finger rests on the screen, and only once', async ({ page }, info) => {
  test.skip(info.project.name !== 'android', '진짜 두 손가락은 크롬 디버깅 통로로만 보낸다')
  await page.goto('/game/conquest')
  const client = await page.context().newCDPSession(page), palm = { x: 200, y: 330, id: 7 }
  const press = async (target, rest = palm) => {
    const box = await target.boundingBox(), finger = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [rest] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [rest, finger] })
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await expect(page.locator('.ct-audience-card')).toHaveCount(2)
  await press(page.getByRole('button', { name: '아이 모드로 시작' }), { x: 200, y: 90, id: 7 })
  await expect(page.locator('.ct-team-card')).toHaveCount(6)
  await press(page.locator('.ct-level-picker summary'), { x: 200, y: 90, id: 7 })
  await expect(page.locator('.ct-level-popover')).toBeVisible()
  await page.keyboard.press('Escape')
  await press(page.locator('.ct-go'), { x: 200, y: 90, id: 7 })
  await expect(page.locator('.ct-land')).toHaveCount(12)
  await press(page.getByRole('button', { name: '놀이 방법' }))
  await expect(page.locator('.ct-guide')).toBeVisible()
  await press(page.getByRole('button', { name: '알겠어요' }), { x: 200, y: 70, id: 7 })
  await expect(page.locator('.ct-guide')).toHaveCount(0)
  await press(page.getByRole('button', { name: '소리 끄기' }))
  await expect(page.getByRole('button', { name: '소리 켜기' })).toBeVisible()
  await page.waitForTimeout(1500)
  await press(page.getByRole('button', { name: '이번 탄 다시 시작' }))
  await expect(page.locator('.ct-battle-clock')).toHaveText('0:00')
  await press(page.getByRole('button', { name: '팀 · 모험 고르기' }))
  await expect(page.locator('.ct-team-card')).toHaveCount(6)
})
