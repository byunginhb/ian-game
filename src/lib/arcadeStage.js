/** 화면 전체를 쓰는 캔버스 게임의 공용 뼈대: 크기 맞추기와 고정 간격 시뮬레이션. */
import { gameClock } from './gameClock.js'

export const STEP = 1 / 120

export const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(width)), height: Math.max(1, Math.ceil(height)) })
export const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 씨앗이 같으면 늘 같은 순서로 나오는 난수. 그림의 흔들림과 테스트에 쓴다. */
export function seeded(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * stage: { layout({ width, height, dpr }), step(dt) → 사건 목록, animate?(dt), draw(ctx) }
 * fonts는 캔버스 글씨에 쓰는 [글꼴, 글자들] 목록. draw는 CSS 픽셀 좌표로 그린다.
 */
export function mountStage({ host, canvas, stage, emit }) {
  const ctx = canvas.getContext('2d')
  let width = 0, height = 0, dpr = 1, last = null, debt = 0, frame = null, timer = null

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    stage.draw(ctx)
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h || (w === width && h === height)) return
    width = w; height = h
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
    stage.layout({ width, height, dpr })
    draw() // 캔버스 크기를 바꾸면 그림이 지워진다. 일시정지 중에도 빈 화면을 보이지 않는다.
  }

  function loop(now) {
    frame = gameClock.requestAnimationFrame(loop)
    if (!width) return
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now; debt += dt
    while (debt >= STEP) { debt -= STEP; for (const event of stage.step(STEP)) emit(event) }
    stage.animate?.(dt)
    draw()
  }

  const observer = new ResizeObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(resize, width ? 120 : 0) })
  observer.observe(host)
  resize()
  frame = gameClock.requestAnimationFrame(loop)
  // 캔버스 글씨는 웹폰트가 늦게 오면 기본 글꼴로 굳는다. 필요한 글자를 미리 부르고, 도착할 때마다 다시 굽는다.
  const rebake = () => { if (frame !== null && width) { stage.layout({ width, height, dpr }); draw() } }
  document.fonts?.addEventListener('loadingdone', rebake)
  for (const [font, text] of stage.fonts ?? []) document.fonts?.load(font, text).catch(() => {})
  return () => { observer.disconnect(); document.fonts?.removeEventListener('loadingdone', rebake); window.clearTimeout(timer); gameClock.cancelAnimationFrame(frame); frame = null }
}
