import { expect, test } from '@playwright/test'

const path = '/game/who-is-there'
const setRandom = (page, value = .01) => page.addInitScript((value) => { Math.random = () => value }, value)
const getTarget = (page, label) => page.getByRole('button', { name: new RegExp(`^[1-3]번 ${label}$`) })

async function start(page, world) {
  await page.goto(path)
  await page.getByRole('button', { name: '게임 소리' }).click()
  if (world) await page.getByRole('button', { name: world, exact: true }).click()
  await page.getByRole('button', { name: world ? '이곳에서 연습!' : '모험 시작!' }).click()
}

async function meetVillain(page) {
  await page.getByRole('button', { name: '준비됐어!' }).click()
  await expect(page.getByText('뿔투성이야! 얼른 숨어!')).toBeVisible()
}

test('campaign has eight playable boards on touch and keyboard and saves a full-clear record', async ({ page }, testInfo) => {
  test.setTimeout(60000)
  await setRandom(page)
  await start(page)
  const choices = ['눈 덮인 바위', '얼음집', '검은 큰 바위', '식은 용암 바위',
    '잎이 무성한 덤불', '빈 통나무', '열린 흙굴', '단단한 바위']
  for (const [index, label] of choices.entries()) {
    await expect(page.getByLabel(`전체 8판 중 ${index + 1}번째`)).toBeVisible()
    await meetVillain(page)
    const target = getTarget(page, label)
    if (testInfo.project.use.hasTouch) await target.tap()
    else await page.keyboard.press((await target.getAttribute('aria-label')).at(0))
    await expect(page.getByText('쏙! 둘 다 숨었다!')).toBeVisible()
    await page.getByRole('button', { name: index === 7 ? '결과 보기' : '다음 판' }).click()
  }
  await expect(page.getByRole('heading', { name: '숨바꼭질 대장!' })).toBeVisible()
  await expect(page.getByText('8 / 8')).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ian-who-is-there-best-child-all'))).toBe('8')
  await page.getByRole('button', { name: '다시 하기' }).click()
  await expect(page.getByLabel('전체 8판 중 1번째')).toBeVisible()
})

test('an icy route skids, and hiding when a friend appears loses the round', async ({ page }) => {
  await setRandom(page, .4)
  await start(page, '얼음 동굴')
  await expect(getTarget(page, '얼음집')).toHaveAttribute('aria-disabled', 'true')
  await meetVillain(page)
  await getTarget(page, '얼음집').click()
  await expect(page.getByText('입구가 얼어서 미끄러워요!')).toBeVisible()
  await expect(page.locator('.wit-run-slip')).toBeVisible()
  await page.getByRole('button', { name: '다음 판' }).click()
  await page.getByRole('button', { name: '준비됐어!' }).click()
  await expect(page.getByText(/뿔 없는 .* 기다려요/)).toBeVisible()
  await getTarget(page, '얼음집').click()
  await expect(page.getByText('앗, 친구가 왔어요!')).toBeVisible()
})

test('adult countdown starts only at the villain and does not advance during pause', async ({ page }) => {
  await setRandom(page)
  await page.goto(path)
  await page.getByRole('button', { name: '게임 소리' }).click()
  await page.getByRole('button', { name: '어른 2초' }).click()
  await page.getByRole('button', { name: '나무 숲', exact: true }).click()
  await page.getByRole('button', { name: '이곳에서 연습!' }).click()
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '제한 시간 2초')
  await page.getByRole('button', { name: '준비됐어!' }).click()
  await expect(page.getByText(/뿔 없는 .* 기다려요/)).toBeVisible()
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '제한 시간 2초')
  await expect(page.getByText('뿔투성이야! 얼른 숨어!')).toBeVisible()
  await page.getByRole('button', { name: '게임 일시정지' }).click()
  const clock = page.locator('.wit-clock')
  const pausedWidth = await clock.locator('.wit-clock-track span').getAttribute('style')
  await page.waitForTimeout(2250)
  await expect(clock.locator('.wit-clock-track span')).toHaveAttribute('style', pausedWidth)
  await page.getByRole('button', { name: '계속하기' }).click()
  await expect(page.getByText('뿔투성이야! 얼른 숨어!')).toBeVisible()
  await expect(page.getByText('시간이 다 됐어요!')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '남은 시간 0초')
})
