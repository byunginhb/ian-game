import { test, expect } from '@playwright/test'
import { games } from '../src/data/games.js'

test('language follows game navigation and survives a reload', async ({ page }) => {
  await page.goto('/')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('lang', 'ko')
  await page.getByRole('button', { name: 'English' }).click()
  await expect(html).toHaveAttribute('lang', 'en')
  await expect(page.locator('.game-card')).toHaveCount(games.length)
  await expect(page.locator('.game-grid')).not.toContainText(/[가-힣]/)
  await page.locator('a.game-card[href="/game/treasure-kingdom"]').click()
  await expect(page.locator('.tk-title-copy')).toContainText('Treasure Quest')
  await page.reload()
  await expect(page.locator('.session-title')).toContainText('Treasure Quest')
  await page.locator('.session-home').click()
  await page.getByRole('button', { name: '한국어' }).click()
  await expect(html).toHaveAttribute('lang', 'ko')
  await expect(page.locator('.home-recent')).toContainText('보물찾기')
})
