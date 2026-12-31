import { test, expect } from '@playwright/test'

// GPU 없는 테스트 환경은 전장 캔버스를 CPU로 그려 느리다.
test.beforeEach(() => { test.setTimeout(60000) })

// 진짜 터치를 보내려면 크롬 디버깅 통로가 필요하다.
test.describe('conquest drags by touch', () => {
  test.beforeEach(({ page }, info) => { test.skip(!page || info.project.name !== 'android', '터치 화면에서만 본다') })

  async function battle(page) {
    await page.goto('/game/conquest')
    await page.getByRole('button', { name: '아이 모드로 시작', exact: true }).click()
    await page.getByRole('button', { name: /1탄 출정하기/ }).click()
    await expect(page.locator('.ct-land-ours').first()).toBeVisible()
    await page.locator('.ct-board').scrollIntoViewIfNeeded()
    const centre = (land) => land.locator('.ct-troop-count').evaluate((node) => { const box = node.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 } })
    const from = await centre(page.locator('.ct-land-ours').first())
    const others = await Promise.all((await page.locator('.ct-land:not(.ct-land-ours)').all()).map(centre))
    const to = others.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0]
    const client = await page.context().newCDPSession(page)
    const touch = (type, ...points) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(({ x, y, id = 1 }) => ({ x, y, id })) })
    return { from, to, touch, armies: page.locator('.ct-fleet[data-owner="0"]') }
  }
  const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

  test('a quick flick sends the army', async ({ page }) => {
    const { from, to, touch, armies } = await battle(page)
    await touch('touchStart', from); await touch('touchMove', to); await touch('touchEnd')
    await expect(armies).toHaveCount(1)
  })

  test('a palm already resting on the screen does not block the drag', async ({ page }) => {
    const { from, to, touch, armies } = await battle(page)
    const board = await page.locator('.ct-board').boundingBox(), palm = { x: board.x + board.width - 8, y: board.y + 8, id: 7 }
    await touch('touchStart', palm)
    await touch('touchStart', palm, from)
    for (const t of [0.3, 0.7, 1]) await touch('touchMove', palm, between(from, to, t))
    await touch('touchEnd')
    await expect(armies).toHaveCount(1)
  })

  test('the page never scrolls while dragging on the map', async ({ page }) => {
    const { from, touch } = await battle(page), before = await page.evaluate(() => [scrollY, document.querySelector('.game-content')?.scrollTop])
    await touch('touchStart', from)
    for (const step of [40, 90, 150]) await touch('touchMove', { x: from.x, y: from.y - step })
    await touch('touchEnd')
    expect(await page.evaluate(() => [scrollY, document.querySelector('.game-content')?.scrollTop])).toEqual(before)
  })
})
