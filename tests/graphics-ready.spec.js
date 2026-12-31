import { test, expect } from '@playwright/test'

// 사파리의 그래픽 프로세스가 늦게 뜨는 상황: 처음 2.5초 동안 큰 캔버스의 픽셀 읽기와 무늬 만들기가 실패한다.
const slowGraphics = () => {
  const proto = CanvasRenderingContext2D.prototype, until = performance.now() + 2500
  const guard = (name, sizeOf) => {
    const real = proto[name]
    proto[name] = function (...args) {
      const canvas = sizeOf(this, args)
      if (performance.now() < until && canvas.width * canvas.height > 128 * 128) throw new DOMException('The object is in an invalid state.', 'InvalidStateError')
      return real.apply(this, args)
    }
  }
  guard('getImageData', (ctx) => ctx.canvas)
  guard('createPattern', (ctx, [image]) => image)
}

for (const id of ['tetris', 'math-spell', 'code-adventure', 'help-me', 'word-puzzle', 'suika']) {
  test(`${id} waits for slow graphics instead of going blank`, async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(slowGraphics)
    await page.goto(`/game/${id}`)
    await expect(page.locator('.game-session canvas').first()).toBeVisible({ timeout: 30000 })
    expect(errors).toEqual([])
  })
}
