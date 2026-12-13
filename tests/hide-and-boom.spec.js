import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

const path = '/game/hide-and-boom'
const player = (page) => page.locator('.hb-battle-head .hb-life')
const boss = (page) => page.locator('.hb-life-enemy')
const slots = (page) => page.getByRole('group', { name: '엄폐물 선택' }).getByRole('button')
const active = (page) => page.getByRole('region', { name: '엄폐 전투 구역' })

async function start(page, arena = '얼음 동굴') {
  await page.goto(path)
  await page.getByRole('button', { name: '게임 소리' }).click()
  await page.getByRole('button', { name: arena, exact: true }).click()
  await page.getByRole('button', { name: '전투 시작' }).click()
  await expect(active(page)).toBeVisible()
}

test('sheltered throws hurt the villain and broken cover protects until impact, then regrows', async ({ page }, testInfo) => {
  await start(page, '불꽃 계곡')
  const throwButton = page.getByRole('button', { name: '폭탄 던지기' })
  const middle = slots(page).nth(1)
  const left = slots(page).first()
  await expect(boss(page)).toHaveAttribute('aria-label', '뿔투성이 에너지 76 / 76')
  if (testInfo.project.use.hasTouch) await throwButton.tap()
  else await page.keyboard.press('Space')
  await expect(boss(page)).toHaveAttribute('aria-label', '뿔투성이 에너지 71 / 76')
  await expect(middle).toHaveAttribute('data-threat', '2')
  await expect(middle).toHaveAttribute('data-hp', '0', { timeout: 6500 })
  await expect(player(page)).toHaveAttribute('aria-label', '뭉치와 보리 에너지 6 / 6')
  await expect(throwButton).toHaveAttribute('aria-disabled', 'true')
  if (testInfo.project.use.hasTouch) await left.tap()
  else await page.keyboard.press('1')
  await expect(left).toHaveAttribute('aria-pressed', 'true')
  await expect(throwButton).toHaveAttribute('aria-disabled', 'false')
  await expect(middle).toHaveAttribute('data-hp', /^[12]$/, { timeout: 13500 })
  await expect(active(page)).toBeInViewport()
  await expect(throwButton).toBeInViewport()
})

test('the warning freezes while paused and stays at the old slot when the player dodges', async ({ page }, testInfo) => {
  await start(page)
  const center = slots(page).nth(1)
  await expect(center).toHaveAttribute('data-threat', '1')
  await page.getByRole('button', { name: '게임 일시정지' }).click()
  const warning = page.locator('.hb-cue-danger b')
  const frozen = await warning.getAttribute('style')
  await page.waitForTimeout(1900)
  await expect(warning).toHaveAttribute('style', frozen)
  const impact = page.waitForFunction(() => {
    const [left, middle] = document.querySelectorAll('.hb-slot')
    if (middle?.dataset.hp === '2') return { left: left.dataset.hp, covered: left.getAttribute('aria-pressed') }
    return false
  })
  await page.getByRole('button', { name: '계속하기' }).click()
  const left = slots(page).first()
  if (testInfo.project.use.hasTouch) await left.tap()
  else await page.keyboard.press('ArrowLeft')
  await expect(left).toHaveAttribute('aria-pressed', 'true')
  expect(await (await impact).jsonValue()).toEqual({ left: '3', covered: 'true' })
  await expect(player(page)).toHaveAttribute('aria-label', '뭉치와 보리 에너지 6 / 6')
})

test('a full fight uses charged shots, saves medals, and continues into the next arena', async ({ page }, testInfo) => {
  test.setTimeout(65000)
  await start(page)
  const touch = testInfo.project.use.hasTouch
  const victory = page.getByRole('heading', { name: '얼음 동굴 격파!' })
  const stopAt = Date.now() + 48000
  let chargedShots = 0
  while (Date.now() < stopAt && !await victory.isVisible()) {
    const state = await page.locator('.hb-battle').evaluateAll(([battle]) => {
      if (!battle) return null
      const readButton = (item) => {
        const box = item.getBoundingClientRect()
        return { x: box.x + box.width / 2, y: box.y + box.height / 2, ready: item.getAttribute('aria-disabled') !== 'true' }
      }
      return {
        slots: Array.from(battle.querySelectorAll('.hb-slot'), (item) => ({
          ...readButton(item),
          selected: item.getAttribute('aria-pressed') === 'true',
          hp: Number(item.dataset.hp),
          threat: Number(item.dataset.threat || 0),
        })),
        standard: readButton(battle.querySelector('.hb-throw.hb-primary')),
        charged: readButton(battle.querySelector('.hb-power')),
      }
    })
    if (state?.slots.length) {
      const current = state.slots.findIndex((slot) => slot.selected)
      const safe = state.slots.findIndex((slot) => slot.hp && !slot.threat)
      const fallback = state.slots.findIndex((slot) => slot.hp)
      const destination = safe === -1 && !state.slots[current].hp ? fallback : safe
      if ((!state.slots[current].hp || state.slots[current].threat) && destination >= 0 && destination !== current) {
        if (touch) await page.touchscreen.tap(state.slots[destination].x, state.slots[destination].y)
        else await page.keyboard.press(String(destination + 1))
      } else if (state.charged.ready) {
        if (touch) await page.touchscreen.tap(state.charged.x, state.charged.y)
        else await page.keyboard.press('x')
        chargedShots++
      } else if (state.standard.ready) {
        if (touch) await page.touchscreen.tap(state.standard.x, state.standard.y)
        else await page.keyboard.press('Space')
      }
    }
    await page.waitForTimeout(100)
  }
  await expect(victory).toBeVisible()
  expect(chargedShots).toBeGreaterThan(0)
  const medals = await page.evaluate(() => JSON.parse(localStorage.getItem('ian-hide-and-boom-medals-v1'))['child-ice'])
  expect(medals).toBeGreaterThanOrEqual(1)
  await page.getByRole('button', { name: '다음 전장' }).click()
  await expect(page.getByRole('heading', { name: '불꽃 계곡' })).toBeVisible()
  await expect(boss(page)).toHaveAttribute('aria-label', '뿔투성이 에너지 76 / 76')
})

test('the former link opens the renamed game and adult difficulty applies on start', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('ian-last-game', 'who-is-there'))
  await page.reload()
  await expect(page.locator('.home-recent')).toHaveAttribute('href', path)
  await page.goto('/game/who-is-there')
  await expect(page).toHaveURL(new RegExp(`${path}$`))
  await expect(page.getByRole('heading', { name: /숨어서 쾅/ })).toBeVisible()
  await page.getByRole('button', { name: '어른 더 빠르게' }).click()
  await page.getByRole('button', { name: '전투 시작' }).click()
  await expect(player(page)).toHaveAttribute('aria-label', '뭉치와 보리 에너지 4 / 4')
  await expect(boss(page)).toHaveAttribute('aria-label', '뿔투성이 에너지 76 / 76')
})
