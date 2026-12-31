import { test, expect } from '@playwright/test'

const GAMES = { tetris: '게임 시작', 'song-ian': null, 'word-puzzle': '게임 시작', 'math-spell': '게임 시작', 'code-adventure': '시작하기', 'help-me': '시작하기', 'tower-defense': '게임 시작',
  'fruit-slash': '시작', 'monster-defense': '수비 시작', 'swimming-race': '경기 시작', 'rhythm-party': /When the Saints/, 'number-squad': '1탄 출동', fortress: '혼자서 도전', conquest: ['아이 모드로 시작', /1탄 출정하기/] }
// 기기 다섯 종 말고도 흔한 노트북·태블릿·접이식 화면
const SIZES = [[1024, 768], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [1180, 820], [768, 1024], [690, 720]]

/** 스크롤 목록 안에 있는 단추를 뺀 모든 단추가 화면 안에서 실제로 눌리는지 본다. */
const blocked = (page) => page.evaluate(() => [...document.querySelectorAll('.game-content button, .game-content a')].flatMap((button) => {
  const box = button.getBoundingClientRect(), name = button.getAttribute('aria-label') ?? button.textContent
  // 해파리는 캔버스에서 직접 누르고, .ms2-choice는 키보드와 화면 낭독기만 쓴다.
  if (box.width < 3 || button.matches('.ms2-choice') || !button.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return []
  for (let node = button.parentElement; node && !node.matches('.game-content'); node = node.parentElement) {
    const style = getComputedStyle(node)
    if (/(auto|scroll)/.test(style.overflowX + style.overflowY) && (node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1)) return []
  }
  if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) return [`${name}: 화면 밖`]
  const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
  return top && (button.contains(top) || top.contains(button)) ? [] : [`${name}: ${top?.className ?? '없음'}에 가림`]
}))

test.describe('remakes on laptops and tablets', () => {
  test.beforeEach(({ page }, info) => { test.skip(!page || info.project.name !== 'desktop', '화면 크기를 직접 바꾸며 본다'); test.setTimeout(240000) })
  for (const [id, start] of Object.entries(GAMES)) {
    test(`${id}: every button is on screen and can be pressed`, async ({ page }) => {
      const problems = []
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height })
        await page.goto(`/game/${id}`)
        await expect(page.locator('.game-loading')).toHaveCount(0, { timeout: 40000 })
        await page.waitForTimeout(500)
        const look = async (when) => problems.push(...(await blocked(page)).map((text) => `${width}x${height} ${when} ${text}`))
        await look('메뉴')
        for (const name of start ? [start].flat() : []) { await page.getByRole('button', { name }).first().click(); await page.waitForTimeout(700); await look(`${name} 다음`) }
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${id}-${width}.jpg`, type: 'jpeg', quality: 70 })
      }
      expect(problems).toEqual([])
    })
  }
})
