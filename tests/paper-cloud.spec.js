import { expect, test } from '@playwright/test'
import sharp from 'sharp'

test('new hero publishes only the cutout; another mobile context can select it and battle', async ({ page, browser }) => {
  test.setTimeout(90000)
  const heroes = new Map()
  const hero = { element:'불', name:'공유 테스트 용사', intro:'테스트 작품', ultimate:'불꽃', energy:80, power:76, defense:55, speed:78, skill:66, luck:71 }
  let aiImageSize, originalSent = false
  const setup = async (context) => {
    await context.route('**/paperCutWorker.js*', route => route.abort())
    await context.route('**/api/origami', async route => {
      const body = route.request().postDataJSON()
      const result = await sharp(Buffer.from(body.image.split(',')[1], 'base64')).metadata()
      aiImageSize = [result.width, result.height]
      originalSent ||= result.width > 280 || result.height > 280
      await route.fulfill({ json: { ...hero, box:[0,0,1000,1000] } })
    })
    await context.route('**/api/paper-army*', async route => {
      if (route.request().method() === 'GET') {
        return route.fulfill({ json: { heroes:[...heroes.values()], hasMore:false } })
      }
      const body = route.request().postDataJSON()
      if (body.action === 'save') {
        expect(body.hero).not.toHaveProperty('cloudKey')
        expect(body.hero).not.toHaveProperty('img')
        const md = await sharp(Buffer.from(body.image.split(',')[1], 'base64')).metadata()
        expect(md.hasAlpha).toBe(true)
        expect(Math.max(md.width, md.height)).toBeLessThanOrEqual(280)
        heroes.set(body.id,{ ...body.hero, id:body.id, img:body.image })
      } else if (body.action === 'remove') heroes.delete(body.id)
      return route.fulfill({ json:{ ok:true } })
    })
  }
  await setup(page.context())
  const secondContext = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true })
  try {
    await setup(secondContext)
    const second = await secondContext.newPage()
    await page.goto('/game/paper-army')
    await second.goto('/game/paper-army')
    await expect(second.locator('.pa-cloud')).toContainText('다른 휴대폰')
    const original = await sharp({ create:{ width:768,height:768,channels:3,background:'#f6f3eb' } })
      .composite([{ input:{create:{width:300,height:280,channels:3,background:'#db2424'}}, left:234, top:240 }]).png().toBuffer()
    await page.locator('input[type=file]').last().setInputFiles({ name:'synthetic.png', mimeType:'image/png', buffer:original })
    await expect(page.locator('.pa-reveal')).toBeVisible({timeout:30000})
    await expect.poll(() => heroes.size, { timeout:15000 }).toBe(1)
    expect(originalSent).toBe(false)
    expect(aiImageSize).toBeDefined()
    await page.getByRole('button',{ name:'병영으로 보내기' }).click()
    await second.getByRole('button',{name:'공용 병영 새로고침'}).click()
    const shared = second.locator('.pa-card-main').filter({hasText:hero.name})
    await expect(shared).toContainText('공용 용사')
    await shared.click()
    await second.locator('.pa-card-main').filter({hasText:'폴짝 개구리 병장'}).click()
    await second.getByRole('button',{ name:/전투 시작/ }).click()
    await expect(second.locator('.pa-battle')).toBeVisible()
    await expect.poll(() => second.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    await expect(page.locator('.pa-card-main').filter({hasText:hero.name})).toHaveCount(1)
    await page.reload()
    await expect(page.locator('.pa-card-main').filter({hasText:hero.name})).toHaveCount(1)
  } finally {
    await secondContext.close()
  }
})
