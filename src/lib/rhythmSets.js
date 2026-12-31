/** 곡마다 다른 무대 구조물. 두 색 조명 관(a, b)의 선만 그리며, 빛 번짐은 굽는 쪽에서 입힌다. */
const TAU = Math.PI * 2
const line = (c, ...points) => { c.moveTo(points[0], points[1]); for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]) }
const each = (n, draw) => { for (let i = 0; i < n; i++) draw(i, n === 1 ? 0 : i / (n - 1)) }
const mirror = (w, draw) => { draw((x) => x); draw((x) => w - x) }

// 상자(0,0)-(w,h)의 바닥이 무대 바닥이다. a와 b는 각각 한 번의 stroke로 칠한다.
export const SETS = {
  // 겹겹의 아치
  arch: {
    a: (c, w, h) => each(3, (i) => { const r = w * (0.49 - i * 0.045); c.moveTo(w / 2 - r, h); c.ellipse(w / 2, h, r, h * (0.98 - i * 0.09), 0, Math.PI, TAU) }),
    b: (c, w, h) => each(13, (i, t) => { const angle = Math.PI * (1 + t), x = w / 2 + Math.cos(angle) * w * 0.33, y = h + Math.sin(angle) * h * 0.72; c.moveTo(x + 3, y); c.arc(x, y, 3, 0, TAU) }),
  },
  // 물결치며 늘어진 전구 줄
  bulbs: {
    a: (c, w, h) => each(4, (i) => { c.moveTo(w * i / 4, h * 0.08); c.quadraticCurveTo(w * (i + 0.5) / 4, h * 0.42, w * (i + 1) / 4, h * 0.08) }),
    b: (c, w, h) => each(4, (i) => each(5, (j) => { const t = (j + 0.5) / 5, x = w * (i + t) / 4, y = h * (0.08 + 0.68 * t * (1 - t)) + 7; c.moveTo(x + 4, y); c.arc(x, y, 4, 0, TAU) })),
  },
  // 크고 작은 둥근 조명 고리
  rings: {
    a: (c, w, h) => mirror(w, (x) => { const at = x(w * 0.13); c.moveTo(at + h * 0.34, h * 0.6); c.arc(at, h * 0.6, h * 0.34, 0, TAU); c.moveTo(at + h * 0.1, h * 0.6); c.arc(at, h * 0.6, h * 0.1, 0, TAU) }),
    b: (c, w, h) => mirror(w, (x) => { const at = x(w * 0.13); each(8, (i) => { const s = Math.sin(TAU * i / 8) * h, k = Math.cos(TAU * i / 8) * h; line(c, at + k * 0.12, h * 0.6 + s * 0.12, at + k * 0.31, h * 0.6 + s * 0.31) }) }),
  },
  // 양쪽에서 올라가는 계단 단상
  steps: {
    a: (c, w, h) => mirror(w, (x) => each(4, (i) => line(c, x(w * i * 0.06), h * (0.4 + i * 0.15), x(w * (i + 1) * 0.06), h * (0.4 + i * 0.15), x(w * (i + 1) * 0.06), h * (0.55 + i * 0.15)))),
    b: (c, w, h) => mirror(w, (x) => each(4, (i) => line(c, x(w * (i * 0.06 + 0.03)), h * (0.47 + i * 0.15), x(w * (i * 0.06 + 0.03)), h))),
  },
  // 육중한 돌기둥
  pillars: {
    a: (c, w, h) => mirror(w, (x) => each(3, (i) => { const l = w * (0.02 + i * 0.085); line(c, x(l), h, x(l), h * (0.14 + i * 0.12), x(l + w * 0.05), h * (0.14 + i * 0.12), x(l + w * 0.05), h) })),
    b: (c, w, h) => mirror(w, (x) => each(3, (i) => each(4, (j) => { const l = w * (0.03 + i * 0.085), y = h * (0.3 + i * 0.12 + j * 0.13); if (y < h) line(c, x(l), y, x(l + w * 0.03), y) }))),
  },
  // X자로 엮은 철골
  truss: {
    a: (c, w, h) => mirror(w, (x) => { line(c, x(w * 0.02), h, x(w * 0.02), h * 0.08); line(c, x(w * 0.17), h, x(w * 0.17), h * 0.08) }),
    b: (c, w, h) => mirror(w, (x) => each(4, (i) => { const y = h * (0.08 + i * 0.23); line(c, x(w * 0.02), y, x(w * 0.17), y + h * 0.23); line(c, x(w * 0.17), y, x(w * 0.02), y + h * 0.23) })),
  },
  // 경기장처럼 높은 조명판
  floodlights: {
    a: (c, w, h) => mirror(w, (x) => { line(c, x(w * 0.1), h, x(w * 0.1), h * 0.5); line(c, x(w * 0.02), h * 0.5, x(w * 0.18), h * 0.5, x(w * 0.18), h * 0.06, x(w * 0.02), h * 0.06, x(w * 0.02), h * 0.5) }),
    b: (c, w, h) => mirror(w, (x) => each(3, (i) => each(3, (j) => { const px = x(w * (0.05 + i * 0.05)), py = h * (0.14 + j * 0.14); c.moveTo(px + 5, py); c.arc(px, py, 5, 0, TAU) }))),
  },
  // 무대 뒤로 떠오르는 해
  sun: {
    a: (c, w, h) => { c.moveTo(w / 2 - h * 0.86, h); c.arc(w / 2, h, h * 0.86, Math.PI, TAU) },
    b: (c, w, h) => each(15, (i, t) => { const k = Math.cos(Math.PI * (1 + t)), s = Math.sin(Math.PI * (1 + t)); line(c, w / 2 + k * h, h + s * h * 0.98, w / 2 + k * (i % 2 ? w * 0.36 : w * 0.46), h + s * h * (i % 2 ? 1.15 : 1.4)) }),
  },
  // 겹겹의 언덕 능선
  horizon: {
    a: (c, w, h) => each(3, (i) => { c.moveTo(0, h * (0.55 + i * 0.16)); c.bezierCurveTo(w * 0.25, h * (0.2 + i * 0.18), w * 0.35, h * (0.9 + i * 0.05), w * 0.5, h * (0.62 + i * 0.13)); c.bezierCurveTo(w * 0.65, h * (0.35 + i * 0.16), w * 0.8, h * (0.85 + i * 0.05), w, h * (0.48 + i * 0.17)) }),
    b: (c, w, h) => mirror(w, (x) => each(4, (i) => line(c, x(w * (0.02 + i * 0.05)), h * 0.12, x(w * (0.02 + i * 0.05)), h * (0.3 + (i % 2) * 0.12)))),
  },
  // 뾰족한 산줄기
  peaks: {
    a: (c, w, h) => line(c, 0, h * 0.75, w * 0.1, h * 0.22, w * 0.18, h * 0.58, w * 0.26, h * 0.32, w * 0.36, h, w * 0.64, h, w * 0.74, h * 0.32, w * 0.82, h * 0.58, w * 0.9, h * 0.22, w, h * 0.75),
    b: (c, w, h) => mirror(w, (x) => { line(c, x(w * 0.066), h * 0.4, x(w * 0.09), h * 0.48, x(w * 0.112), h * 0.4, x(w * 0.138), h * 0.41); line(c, x(w * 0.226), h * 0.46, x(w * 0.26), h * 0.54, x(w * 0.296), h * 0.5) }),
  },
  // 번갈아 선 세로 빛 막대
  bars: {
    a: (c, w, h) => mirror(w, (x) => each(4, (i) => line(c, x(w * (0.015 + i * 0.05)), h, x(w * (0.015 + i * 0.05)), h * (0.1 + i * 0.1)))),
    b: (c, w, h) => mirror(w, (x) => each(4, (i) => line(c, x(w * (0.04 + i * 0.05)), h, x(w * (0.04 + i * 0.05)), h * (0.42 - i * 0.06)))),
  },
  // 파이프오르간처럼 높이가 다른 관
  pipes: {
    a: (c, w, h) => mirror(w, (x) => each(6, (i) => { const at = w * (0.02 + i * 0.034), top = h * (0.42 - Math.sin(Math.PI * i / 5) * 0.34); line(c, x(at), h, x(at), top, x(at + w * 0.02), top, x(at + w * 0.02), h) })),
    b: (c, w, h) => mirror(w, (x) => each(6, (i) => { const at = w * (0.02 + i * 0.034); line(c, x(at + w * 0.003), h * 0.8, x(at + w * 0.01), h * 0.72, x(at + w * 0.017), h * 0.8) })),
  },
  // 활짝 펼친 날개
  wings: {
    a: (c, w, h) => mirror(w, (x) => each(5, (i) => { c.moveTo(x(w * 0.24), h * (0.95 - i * 0.05)); c.quadraticCurveTo(x(w * (0.16 - i * 0.02)), h * (0.75 - i * 0.12), x(w * 0.005), h * (0.72 - i * 0.155)) })),
    b: (c, w, h) => mirror(w, (x) => { c.moveTo(x(w * 0.25), h); c.quadraticCurveTo(x(w * 0.2), h * 0.3, x(w * 0.02), h * 0.04) }),
  },
  // 매달린 눈 결정
  snow: {
    a: (c, w, h) => mirror(w, (x) => [[0.07, 0.3, 0.2], [0.19, 0.55, 0.14], [0.05, 0.78, 0.12]].forEach(([px, py, r]) => each(6, (i) => {
      const k = Math.cos(TAU * i / 6), s = Math.sin(TAU * i / 6), ox = x(w * px), oy = h * py, R = h * r
      line(c, ox, oy, ox + k * R, oy + s * R)
      for (const turn of [-0.6, 0.6]) line(c, ox + k * R * 0.6, oy + s * R * 0.6, ox + k * R * 0.6 + Math.cos(TAU * i / 6 + turn) * R * 0.32, oy + s * R * 0.6 + Math.sin(TAU * i / 6 + turn) * R * 0.32)
    }))),
    b: (c, w, h) => mirror(w, (x) => { line(c, x(w * 0.07), 0, x(w * 0.07), h * 0.1); line(c, x(w * 0.19), 0, x(w * 0.19), h * 0.41) }),
  },
}
