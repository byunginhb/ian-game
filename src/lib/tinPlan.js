/** 화면 크기에 맞춰 무대와 조종판의 자리를 정한다. 캔버스 그림과 DOM 단추가 같은 값을 쓴다. */
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
const rect = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) })

export function makePlan(w, h) {
  const side = h < 440 && w > h * 1.35, wide = !side && w >= 980 && w > h
  if (side) {
    const strip = clamp(w * 0.19, 118, 172), size = Math.min(strip - 14, h - 118), slot = clamp((w - strip * 2) / 5 - 8, 44, 54)
    const scene = rect(strip, 0, w - strip * 2, h), tray = slot * 5 + 16
    return {
      mode: 'side', w, h, scene, panels: [rect(0, 0, strip, h), rect(w - strip, 0, strip, h)],
      dial: rect((strip - size) / 2, h - size - 72, size, size), moves: rect(7, h - 62, strip - 14, 54),
      winder: rect(w - strip + (strip - size) / 2, h - size - 18, size, size), sound: rect(w - strip / 2 - 22, 6, 44, 44),
      tray: rect(w / 2 - tray / 2, h - slot - 8, tray, slot + 4), slot,
    }
  }
  if (wide) {
    const high = clamp(h * 0.24, 156, 208), top = h - high, size = high - 26, middle = w / 2, slot = clamp((w - size * 2 - 330) / 5, 58, 88), tray = slot * 5 + 16
    const reach = Math.min(w / 2 - 18, 620)
    return {
      mode: 'wide', w, h, scene: rect(0, 0, w, top), panels: [rect(0, top, w, high)],
      dial: rect(middle - reach, top + 14, size, size), moves: rect(middle - reach + size + 18, top + high / 2 - 34, 134, 68),
      winder: rect(middle + reach - size, top + 14, size, size), sound: rect(w - 56, 74, 44, 44),
      tray: rect(middle - tray / 2 + (size + 152 - size) / 2 - 20, top + high / 2 - slot / 2 - 4, tray, slot + 8), slot,
    }
  }
  const high = clamp(h * 0.36, 192, 330), top = h - high, slot = clamp((w - 28) / 5 - 2, 46, 76), row = Math.min(slot, high * 0.27) + 6, size = Math.min(high - row - 22, (w - 134) / 2, 260)
  const gap = w - size * 2 - 24, moves = Math.min(gap - 12, 168)
  return {
    mode: 'tall', w, h, scene: rect(0, 0, w, top), panels: [rect(0, top, w, high)],
    dial: rect(12, h - size - 9, size, size), moves: rect(w / 2 - moves / 2, h - size / 2 - 42, moves, 66),
    winder: rect(w - size - 12, h - size - 9, size, size), sound: rect(w - 52, 60, 44, 44),
    tray: rect((w - slot * 5 - 8) / 2, top + 7, slot * 5 + 8, row), slot,
  }
}

/** 이 화면에서 새로 시작할 때의 세계 폭. 좁은 화면은 두 탱크를 가까이 세워 크게 보여준다. */
export const worldWidth = ({ scene }) => Math.round(clamp(scene.w / scene.h * 420, 440, 860))

export function makeView({ mode, scene, tray }, width, floor) {
  const scale = Math.min(scene.w / width, scene.h / 330)
  // 가로로 눕힌 휴대폰은 선반이 땅 위에 겹친다. 탱크를 가리지 않게 땅을 그만큼 올린다.
  const lift = mode === 'side' ? Math.max(0, tray.h + 14 - (floor - 404) * scale) : 0
  const ox = scene.x + (scene.w - width * scale) / 2, base = scene.y + scene.h - lift
  return { scale, x: (x) => ox + x * scale, y: (y) => base - (floor - y) * scale }
}
