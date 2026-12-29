import { test, expect } from '@playwright/test'

const GAMES = {
  'stack-tower': { start: ['게임 시작', 'Start game'], root: '.st-container', save: ['ian-stack-v2', { best: 7 }] },
  'poop-dodge': { start: ['생존 시작', 'Start dodging'], root: '.pd-container', save: ['ian-poop-v2', { best: 7 }] },
  'brick-breaker': { start: ['게임 시작', 'Start game'], root: '.bb-container', save: ['ian-dig-v1', { found: [300, 200], clean: [true] }] },
  'missile-shoot': { start: ['시작하기', 'Start'], root: '.ms-container', save: ['ian-singijeon-v1', { best: 900, reached: 2 }] },
  'star-rescue': { start: ['출동', 'Launch'], root: '.sr-container', save: ['ian-stars-v1', { medals: [3, 1] }] },
}
const readSave = (page, key) => page.evaluate((name) => JSON.parse(localStorage.getItem(name)), key)

async function open(page, id, entries = {}) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate((all) => { for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)) }, entries)
  await page.goto(`/game/${id}`)
  await expect(page.locator(GAMES[id].root)).toBeVisible({ timeout: 15000 })
  return errors
}

test.describe('arcade remakes', () => {
  // GPU 없는 테스트 환경은 캔버스를 CPU로 그려 게임 시계가 천천히 간다.
  test.setTimeout(120000)

  for (const [id, { start, root, save }] of Object.entries(GAMES)) {
    test(`${id}: English everywhere, start button on screen, no overflow`, async ({ page }) => {
      const errors = await open(page, id, { 'ian-language': 'en', [save[0]]: save[1] })
      const area = page.locator(root)
      const hangul = () => area.evaluate((element) => [element.textContent, ...[...element.querySelectorAll('[aria-label], [title]')].flatMap((node) => [node.getAttribute('aria-label'), node.getAttribute('title')])].filter((text) => /[가-힣]/.test(text ?? '')))
      const button = page.getByRole('button', { name: start[1], exact: true })
      await expect(button).toBeInViewport({ ratio: 0.99 }) // 기울인 카드는 비율이 0.9999로 나온다.
      expect(await hangul()).toEqual([])
      await button.click()
      await expect(button).toHaveCount(0)
      await page.waitForTimeout(600)
      expect(await hangul()).toEqual([])
      const sound = page.getByRole('button', { name: 'Sound' })
      await expect(sound).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
      await sound.click()
      await expect(sound).toHaveAttribute('aria-pressed', 'false')
      expect((await readSave(page, save[0])).muted).toBe(true)
      expect(errors).toEqual([])
    })

    test(`${id}: a broken save still opens a playable game`, async ({ page }) => {
      const errors = await open(page, id, { [save[0]]: { best: 'x', found: 'x', clean: 3, medals: { a: 1 }, reached: -4, muted: 'yes' } })
      await page.getByRole('button', { name: start[0], exact: true }).click()
      await expect(page.locator(root)).toHaveAttribute('data-phase', 'playing')
      expect(errors).toEqual([])
    })
  }

  test('stack tower keeps the old record, builds, falls and lists the floors', async ({ page }) => {
    await open(page, 'stack-tower', { 'stack-best': '2' })
    await expect(page.locator('.st-note')).toHaveText('최고 기록 2층')
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    const area = page.locator('.st-game-area'), box = await area.boundingBox()
    const directory = page.getByRole('dialog')
    for (let i = 0; i < 160 && !(await directory.count()); i++) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(230) }
    await expect(directory).toBeFocused()
    const height = Number(await page.locator('.st-total strong').textContent())
    expect((await readSave(page, 'ian-stack-v2')).best).toBe(Math.max(2, height))
    await expect(directory.locator('li b').filter({ hasText: /F$/ })).toHaveCount(Math.min(6, height))
    await directory.getByRole('button', { name: '다시 짓기' }).click()
    await expect(page.locator('.st-hud-score')).toHaveText('0')
  })

  test('standing still in the poop rain ends with a picture diary', async ({ page }) => {
    await open(page, 'poop-dodge')
    await page.getByRole('button', { name: '생존 시작' }).click()
    await expect(page.getByRole('img', { name: '깨끗한 옷 3벌' })).toBeVisible()
    const diary = page.getByRole('dialog', { name: '그림일기' })
    await expect(diary).toBeVisible({ timeout: 100000 })
    await expect(diary).toBeFocused()
    await expect(diary.getByRole('img', { name: /오늘은 하늘에서 똥이 내렸다\. 똥을 \d+개나? 피했는데 .+ 똥에 맞고 말았다/ })).toBeVisible()
    expect(await diary.getByAltText('마지막 순간을 그린 그림').evaluate((image) => image.naturalWidth)).toBeGreaterThan(100)
    const again = diary.getByRole('button', { name: '다시 하기' })
    await again.click()
    await expect(diary).toHaveCount(0)
    await expect(page.getByRole('img', { name: '깨끗한 옷 3벌' })).toBeVisible()
  })

  test('the plank launches the ball with a tap or Space, and later sites stay locked', async ({ page }) => {
    await open(page, 'brick-breaker', { 'ian-dig-v1': { found: [300], clean: [true] } })
    await expect(page.getByRole('button', { name: '1번 암모나이트, 최고 300점' })).toBeEnabled()
    await expect(page.getByRole('button', { name: '3번 발굴지, 잠김' })).toBeDisabled()
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    await expect(page.locator('.bb-tag span')).toHaveText('2번 발굴지')
    await expect(page.locator('.bb-guide')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.locator('.bb-guide')).toHaveCount(0)
    await expect.poll(async () => Number(await page.locator('.bb-tag strong').textContent()), { timeout: 30000 }).toBeGreaterThan(0)
  })

  test('rocket arrows fire by themselves and the big rocket is spent once', async ({ page }) => {
    await open(page, 'missile-shoot', { 'ian-singijeon-v1': { best: 10, reached: 1 } })
    await expect(page.getByRole('button', { name: /^3탄.*잠김$/ })).toBeDisabled()
    await page.getByRole('button', { name: /^1탄/ }).click()
    const field = await page.locator('.ms-field').boundingBox()
    await page.mouse.move(field.x + field.width * 0.5, field.y + field.height * 0.7); await page.mouse.down()
    await expect.poll(async () => Number((await page.locator('.ms-score strong').textContent()).replace(/,/g, '')), { timeout: 40000 }).toBeGreaterThan(0)
    await page.mouse.up()
    const big = page.locator('.ms-bomb'), left = Number(await big.locator('b').textContent())
    await big.click()
    await expect(big.locator('b')).toHaveText(String(left - 1))
  })

  test('holding hooks the thread, letting go flies, and the hint follows along', async ({ page }) => {
    await open(page, 'star-rescue')
    await expect(page.getByRole('button', { name: '돌고래자리, 잠김' })).toBeDisabled()
    await page.getByRole('button', { name: '출동', exact: true }).click()
    const tip = page.locator('.sr-tip')
    await expect(tip).toContainText('꾹 누르면')
    const field = await page.locator('.sr-field').boundingBox()
    await page.mouse.move(field.x + field.width / 2, field.y + field.height / 2)
    await page.mouse.down(); await page.waitForTimeout(500); await page.mouse.up()
    await expect(tip).not.toContainText('꾹 누르면')
    await page.keyboard.down('Space'); await page.waitForTimeout(300)
    await page.getByRole('button', { name: '게임 일시정지' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: '계속하기' }).click()
    await expect(page.locator('.sr-container')).toHaveAttribute('data-phase', 'playing')
  })

  test('leaving while the tower is still falling keeps the record, and a double tap is forgiven', async ({ page }) => {
    await open(page, 'stack-tower')
    await page.getByRole('button', { name: '게임 시작', exact: true }).click()
    const box = await page.locator('.st-game-area').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2
    const height = async () => Number(await page.locator('.st-hud-score').textContent())
    for (let i = 0; i < 60 && (await height()) < 1; i++) { await page.mouse.click(x, y); await page.waitForTimeout(120) }
    await page.mouse.click(x, y); await page.mouse.click(x, y)
    await expect(page.locator('.st-container')).toHaveAttribute('data-phase', 'playing')
    for (let i = 0; i < 300 && (await page.locator('.st-container').getAttribute('data-phase')) === 'playing'; i++) { await page.mouse.click(x, y); await page.waitForTimeout(200) }
    const built = await height()
    await page.locator('.session-home').click()
    await expect(page.locator('.game-card').first()).toBeVisible()
    expect((await readSave(page, 'ian-stack-v2')).best).toBe(built)
  })

  for (const id of Object.keys(GAMES)) {
    test(`${id}: turning the screen mid-game keeps playing without errors`, async ({ page }) => {
      const errors = await open(page, id)
      await page.setViewportSize({ width: 844, height: 390 })
      await page.waitForTimeout(400)
      await page.getByRole('button', { name: GAMES[id].start[0], exact: true }).click()
      await page.keyboard.press('Space')
      await page.waitForTimeout(500)
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForTimeout(900)
      await expect(page.locator(GAMES[id].root)).toHaveAttribute('data-phase', /playing|ending|result|empty/)
      const canvas = await page.locator('.game-content canvas').last().evaluate((element) => element.isConnected)
      expect(canvas).toBe(true)
      expect(errors).toEqual([])
    })
  }
})
