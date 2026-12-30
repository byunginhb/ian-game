/** 점토 인형들. 1칸 = 1. 앞(+z)이 카메라 쪽이고, 위에서 내려다보므로 얼굴은 위쪽으로 치켜든다. */
import { join, lump, plate, snake } from './clayKit.js'

/** 번개 모양, 높이 약 2 */
const BOLT = [[0.34, 1], [-0.42, -0.08], [-0.04, -0.08], [-0.3, -1], [0.46, 0.2], [0.08, 0.2]]
const boltPlateOf = (k, rest) => plate({ outline: BOLT.map(([x, y]) => [x * k, y * k]), thick: 0.12 * k, bevel: 0.09 * k, tint: '#ffd23f', mix: '#ffad2b', freq: 3, seed: 97, ...rest })
const INK = '#2b1d1a', WHITE = '#f7efe0'
const eye = (x, y, z, r, seed = 1, look = 0) => [
  lump({ size: [r, r, r * 0.8], at: [x, y, z], tint: WHITE, seed, detail: 0.55, dents: 0, shade: 0.12 }),
  lump({ size: [r * 0.5, r * 0.52, r * 0.42], at: [x + look, y + r * 0.34, z + r * 0.62], tint: INK, seed: seed + 1, detail: 0.45, dents: 0, shade: 0 }),
]
const eyes = (gap, y, z, r, seed = 3) => [...eye(-gap, y, z, r, seed, r * 0.12), ...eye(gap, y, z, r * 0.92, seed + 5, -r * 0.1)]
const brow = (x, y, z, tilt, width, tint = INK) => snake({ points: [[x - width, y - tilt, z], [x, y + 0.02, z + 0.03], [x + width, y + tilt, z]], radius: width * 0.3, sides: 6, tint, dents: 0, segments: 6 })
const mouth = (y, z, width, tint = INK) => snake({ points: [[-width, y + width * 0.3, z - 0.05], [0, y - width * 0.15, z + 0.04], [width, y + width * 0.3, z - 0.05]], radius: width * 0.2, sides: 6, tint, dents: 0, segments: 7 })
const feet = (gap, r, tint, z = 0.25) => [-1, 1].map((s) => lump({ size: [r, r * 0.6, r * 1.3], at: [s * gap, r * 0.45, z], tint, seed: 8 + s, detail: 0.5, dents: 0 }))
const horn = (s, x, y, length, tint, seed) => snake({ points: [[s * x, y, 0], [s * (x + length * 0.45), y + length * 0.35, 0.05], [s * (x + length * 0.5), y + length, 0.12]], radius: (t) => length * 0.26 * (1 - t * 0.85), ends: 0.05, sides: 8, tint, seed })

/** 반지름 1 기준. 몸은 soft(말랑이), 눈과 장식은 보통 점토. */
const ENEMY_PARTS = {
  basic: () => [
    lump({ size: [0.98, 1, 0.9], bend: 0.2, at: [-0.05, 0.95, 0], tint: '#7fbf3f', mix: '#a9d957', soft: 1, seed: 2, dents: 3 }),
    ...eyes(0.34, 1.35, 0.62, 0.27), mouth(0.93, 0.93, 0.2),
    snake({ points: [[0.12, 1.85, 0], [0.18, 2.15, 0], [0.42, 2.3, 0.05]], radius: 0.07, tint: '#4c7d2a', sides: 6 }),
    lump({ size: [0.24, 0.08, 0.15], at: [0.6, 2.32, 0.05], turn: [0.3, 0, 0.2], tint: '#5c9a30', detail: 0.5 }),
  ],
  fast: () => [
    lump({ size: [0.82, 0.86, 1.15], taper: -0.15, at: [0, 0.85, 0], tint: '#3f9bd0', mix: '#7cc7e8', soft: 1, seed: 4 }),
    snake({ points: [[0, 0.95, -0.8], [0.1, 1.25, -1.45], [-0.1, 1.05, -2.1]], radius: (t) => 0.42 * (1 - t * 0.9), tint: '#3f9bd0', mix: '#d9f0f7', soft: 1, seed: 6 }),
    ...[-1, 1].map((s) => lump({ size: [0.5, 0.12, 0.3], at: [s * 1.0, 1.15, -0.15], turn: [0.2, s * 0.5, s * 0.5], tint: '#d9eff5', seed: 9, detail: 0.6 })),
    ...eyes(0.3, 1.32, 0.72, 0.25), brow(-0.32, 1.62, 0.7, -0.09, 0.2), brow(0.32, 1.62, 0.7, 0.09, 0.2),
  ],
  tank: () => [
    lump({ size: [1, 0.92, 0.98], square: 2.3, at: [0, 0.9, 0], tint: '#a8612c', mix: '#c98442', soft: 1, seed: 11 }),
    ...[[0, 1.72, -0.12, 0.5], [-0.62, 1.4, -0.28, 0.42], [0.62, 1.4, -0.28, 0.42], [0, 1.3, -0.82, 0.46], [-0.75, 0.8, -0.55, 0.36], [0.75, 0.8, -0.55, 0.36]].map(([x, y, z, r], i) => (
      lump({ size: [r, 0.16, r * 0.9], square: 3, at: [0, 0, 0], turn: [z * 0.9, 0, -x * 0.95], tint: '#5b3a22', mix: '#7a5230', seed: 20 + i, detail: 0.7 }).translate(x, y, z))),
    ...eyes(0.34, 1.05, 0.86, 0.22), brow(-0.34, 1.32, 0.88, -0.1, 0.22), brow(0.34, 1.32, 0.88, 0.1, 0.22), ...feet(0.5, 0.36, '#7a4a22'),
  ],
  swarm: () => [
    lump({ size: [0.95, 0.9, 0.92], at: [0, 0.85, 0], tint: '#f0b91f', mix: '#ffe067', soft: 1, seed: 13 }),
    lump({ size: [0.3, 0.17, 0.34], at: [0, 1.0, 0.98], tint: '#e0661c', seed: 2, detail: 0.6 }),
    ...[-1, 1].map((s) => lump({ size: [0.17, 0.36, 0.42], at: [s * 0.93, 0.85, -0.05], turn: [0.3, 0, s * -0.3], tint: '#d9970f', seed: 5, detail: 0.5 })),
    ...[-0.18, 0.02, 0.2].map((x, i) => snake({ points: [[x * 0.5, 1.6, 0], [x, 2.05, -0.08]], radius: 0.09, tint: '#e0661c', sides: 6, seed: i + 1 })),
    ...eyes(0.36, 1.32, 0.68, 0.21),
  ],
  dart: () => [
    lump({ size: [0.78, 0.8, 1.2], taper: 0.1, at: [0, 0.85, 0.05], tint: '#e8562a', mix: '#ff9a4d', soft: 1, seed: 17 }),
    snake({ points: [[0, 0.9, -0.9], [0.55, 1.2, -1.3], [-0.45, 1.3, -1.7], [0.3, 1.5, -2.3]], radius: (t) => 0.3 * (1 - t * 0.75), tint: '#ffd23f', seed: 3, segments: 18 }),
    ...[-1, 1].map((s) => lump({ size: [0.2, 0.55, 0.2], taper: 0.9, at: [s * 0.42, 1.75, -0.1], turn: [-0.35, 0, s * -0.35], tint: '#c23f1c', seed: 6, detail: 0.6 })),
    ...eyes(0.3, 1.28, 0.82, 0.24), brow(-0.3, 1.55, 0.82, -0.12, 0.19), brow(0.3, 1.55, 0.82, 0.12, 0.19),
  ],
  brute: () => [
    lump({ size: [1.02, 0.95, 0.9], square: 2.6, taper: 0.12, at: [0, 0.95, 0], tint: '#6e6a78', mix: '#8e8798', soft: 0.7, seed: 23, dents: 4 }),
    ...[-1, 1].map((s) => lump({ size: [0.42, 0.44, 0.46], square: 2.5, at: [s * 1.12, 0.55, 0.35], tint: '#8e8798', mix: '#5c5866', seed: 26 + s, detail: 0.8 })),
    ...[-1, 1].map((s) => horn(s, 0.55, 1.62, 0.75, '#eadfc6', 4)),
    lump({ size: [0.55, 0.28, 0.24], at: [0, 0.86, 0.85], tint: '#a59cae', seed: 7, detail: 0.7 }),
    ...eyes(0.36, 1.34, 0.76, 0.18), brow(-0.38, 1.56, 0.78, -0.12, 0.28), brow(0.38, 1.56, 0.78, 0.12, 0.28), ...feet(0.5, 0.4, '#4c4855'),
  ],
  splitter: () => [
    lump({ size: [0.7, 0.92, 0.82], at: [-0.42, 0.9, 0], tint: '#e2609b', mix: '#f7a3c4', soft: 1, seed: 29 }),
    lump({ size: [0.7, 0.86, 0.82], at: [0.46, 0.86, 0.02], tint: '#e2609b', mix: '#f7a3c4', soft: 1, seed: 31 }),
    snake({ points: [[0.02, 1.62, -0.35], [0.03, 1.55, 0.3], [0.03, 0.9, 0.78], [0.03, 0.35, 0.65]], radius: 0.055, tint: '#a5305f', sides: 6 }),
    ...eye(-0.42, 1.36, 0.6, 0.26, 4), ...eye(0.46, 1.32, 0.62, 0.25, 9),
  ],
  mini: () => [lump({ size: [0.95, 0.95, 0.92], at: [0, 0.9, 0], tint: '#f08db4', mix: '#ffc4da', soft: 1, seed: 33, detail: 0.8 }), ...eyes(0.34, 1.32, 0.68, 0.27)],
}

const crown = (tint, y, r, spikes, height, gem) => [
  snake({ points: Array.from({ length: 9 }, (_, i) => [Math.sin((i / 8) * 6.283) * r, y, Math.cos((i / 8) * 6.283) * r * 0.9 - 0.1]), radius: 0.12, ends: 0.01, tint, segments: 26, seed: 5 }),
  ...Array.from({ length: spikes }, (_, i) => {
    const a = (i / spikes) * 6.283, tall = height * (i === 0 ? 1.25 : 1)
    return lump({ size: [0.17, tall, 0.13], taper: 0.85, at: [Math.sin(a) * r, y + tall * 0.7, Math.cos(a) * r * 0.9 - 0.1], tint, seed: 40 + i, detail: 0.6 })
  }),
  ...(gem ? [lump({ size: [0.15, 0.15, 0.12], at: [0, y + 0.06, r * 0.9], tint: gem, detail: 0.5, seed: 3 })] : []),
]
const cheeks = (tint) => [-1, 1].map((s) => lump({ size: [0.17, 0.1, 0.07], at: [s * 0.68, 1.02, 0.72], tint, detail: 0.45, dents: 0 }))
const fangs = (y, z) => [-1, 1].map((s) => lump({ size: [0.08, 0.17, 0.07], taper: -0.8, at: [s * 0.16, y, z], tint: WHITE, detail: 0.45, dents: 0 }))

const BOSS_PARTS = [
  () => [lump({ size: [1, 0.98, 0.94], at: [0, 0.95, 0], tint: '#e5558f', mix: '#ff9cc2', soft: 1, seed: 41, dents: 3 }), ...crown('#f2b632', 1.78, 0.55, 5, 0.26, '#d92f45'), ...eyes(0.36, 1.28, 0.74, 0.26), ...cheeks('#c23a6c'), mouth(0.86, 0.94, 0.2, '#7a1f44')],
  () => [lump({ size: [1.02, 0.96, 0.94], square: 2.2, at: [0, 0.95, 0], tint: '#c8302a', mix: '#ea6a45', soft: 1, seed: 43, dents: 3 }), ...[-1, 1].map((s) => horn(s, 0.5, 1.6, 0.85, '#3a2024', 6)), ...eyes(0.36, 1.26, 0.78, 0.23), brow(-0.38, 1.52, 0.8, -0.14, 0.27), brow(0.38, 1.52, 0.8, 0.14, 0.27), mouth(0.78, 0.96, 0.32, '#40100e'), ...fangs(0.82, 0.98)],
  () => [lump({ size: [1.05, 1, 0.96], at: [0, 0.96, 0], tint: '#7d4aa8', mix: '#b07fd0', soft: 1, seed: 47, dents: 4 }), ...crown('#f2b632', 1.8, 0.62, 7, 0.42, '#3fb0c9'), ...eyes(0.38, 1.28, 0.76, 0.27), brow(-0.4, 1.58, 0.74, -0.08, 0.26, '#3d1d5c'), brow(0.4, 1.58, 0.74, 0.08, 0.26, '#3d1d5c'), ...cheeks('#d472b8'), mouth(0.82, 0.97, 0.24, '#3d1d5c')],
  () => [lump({ size: [1.08, 1, 0.98], square: 2.3, at: [0, 0.97, 0], tint: '#5a1c26', mix: '#8f2f31', soft: 0.8, seed: 53, dents: 5 }), ...[-1, 1].map((s) => horn(s, 0.6, 1.5, 1.15, '#1f1618', 7)), ...crown('#1f1618', 1.76, 0.5, 6, 0.3), ...eye(-0.38, 1.26, 0.8, 0.22, 4).slice(0, 0), ...[-1, 1].map((s) => lump({ size: [0.24, 0.17, 0.14], at: [s * 0.38, 1.24, 0.82], turn: [0, 0, s * 0.35], tint: '#ff9a1f', soft: 1, detail: 0.6, dents: 0 })), brow(-0.42, 1.46, 0.84, -0.17, 0.32), brow(0.42, 1.46, 0.84, 0.17, 0.32), mouth(0.74, 0.99, 0.38, '#120a0b'), ...fangs(0.8, 1.02)],
]
export const enemyModel = (type) => join(ENEMY_PARTS[type]())
export const bossModel = (index) => join(BOSS_PARTS[index]())

/* ── 타워 ── */
const GOLD = '#f2b632', WOOD = '#8a5a34'
const pad = (tint, mix, seed) => lump({ size: [0.46, 0.09, 0.46], square: [4, 2.6], at: [0, 0.07, 0], tint, mix, seed, dents: 3, dent: 0.03, rough: 0.02 })
/** 단계 표시: 받침 앞에 눌러 붙인 금빛 점토 단추 */
const studs = (level) => Array.from({ length: level + 1 }, (_, i) => lump({ size: [0.055, 0.04, 0.055], at: [(i - level / 2) * 0.15, 0.13, 0.41], tint: GOLD, detail: 0.5, dents: 0, seed: 60 + i, shade: 0.1 }))
const bow = (y, z, size, tint) => [
  snake({ points: [[-size, y, z - 0.12], [-size * 0.62, y + 0.02, z + 0.06], [0, y + 0.03, z + 0.13], [size * 0.62, y + 0.02, z + 0.06], [size, y, z - 0.12]], radius: 0.05, tint, seed: 3, segments: 16 }),
  snake({ points: [[-size * 0.95, y, z - 0.12], [0, y, z - 0.16], [size * 0.95, y, z - 0.12]], radius: 0.014, sides: 5, tint: WHITE, dents: 0 }),
]
const arrow = (x, y, z, length) => [
  snake({ points: [[x, y, z - length * 0.5], [x, y, z + length * 0.5]], radius: 0.028, sides: 6, tint: '#d9a868', dents: 0 }),
  lump({ size: [0.075, 0.05, 0.12], taper: 0, at: [x, y, z + length * 0.52], tint: '#c9404a', detail: 0.5, dents: 0 }),
]
const crystal = (x, z, h, lean, seed, tint = '#dff4f7') => lump({ size: [0.13 + h * 0.06, h * 0.62, 0.12 + h * 0.05], square: [1.15, 1.7], at: [0, h * 0.4, 0], tint, mix: '#8fd0e0', soft: 0.8, seed, detail: 0.9, rough: 0.05, dents: 1, dent: 0.06 }).rotateZ(-x * lean).rotateX(z * lean).translate(x, 0.08, z)

/** [고정된 몸, 적을 향해 도는 머리] */
const TOWER_PARTS = {
  arrow: (l) => [[
    pad('#6fa23a', '#8fbf4d', 61), ...studs(l),
    lump({ size: [0.27 + l * 0.015, 0.25 + l * 0.07, 0.27 + l * 0.015], square: [4, 2.2], taper: 0.2, at: [0, 0.34 + l * 0.07, 0], tint: '#c98d52', mix: '#a86b38', seed: 62, dents: 3 }),
    ...(l > 0 ? [snake({ points: Array.from({ length: 9 }, (_, i) => [Math.sin(i / 8 * 6.283) * 0.29, 0.44 + l * 0.08, Math.cos(i / 8 * 6.283) * 0.29]), radius: 0.055, ends: 0.01, tint: '#6fa23a', segments: 22 })] : []),
  ], [
    lump({ size: [0.24, 0.08, 0.24], at: [0, 0.66 + l * 0.14, 0], tint: '#6fa23a', mix: '#4c7d2a', seed: 63 }),
    ...bow(0.8 + l * 0.14, 0.1, 0.34 + l * 0.035, '#7a3f22'), ...arrow(0, 0.83 + l * 0.14, 0.14, 0.5),
    ...(l > 1 ? [...bow(1.0 + l * 0.14, 0.06, 0.27, '#a3552c'), ...arrow(-0.09, 1.03 + l * 0.14, 0.1, 0.4), ...arrow(0.09, 1.03 + l * 0.14, 0.1, 0.4)] : []),
  ]],
  frost: (l) => [[
    pad('#5f93b8', '#8fd0e0', 71), ...studs(l),
    ...[[-0.25, 0.08, 0.42], [0.25, 0.1, 0.36], [0.04, -0.26, 0.5], [-0.04, 0.27, 0.27], ...(l > 0 ? [[0.27, -0.17, 0.5], [-0.27, -0.17, 0.46]] : []), ...(l > 1 ? [[-0.33, 0.24, 0.36], [0.32, 0.27, 0.34]] : [])].map(([x, z, h], i) => crystal(x, z, h * (1 + l * 0.13), 1.4, 72 + i)),
    crystal(0, 0, 0.92 + l * 0.2, 0, 79, '#f7fdfd'),
  ], [
    // 꼭대기에서 도는 눈송이
    ...[0, 1, 2].map((i) => snake({ points: [[-0.2 - l * 0.035, 0, 0], [0.2 + l * 0.035, 0, 0]], radius: 0.036, sides: 6, tint: '#ffffff', soft: 0.5, dents: 0, seed: i + 1 }).rotateZ(i * 1.047).rotateX(-0.75).translate(0, 1.06 + l * 0.24, 0)),
  ]],
  cannon: (l) => [[
    pad('#b4552a', '#d97a3c', 81), ...studs(l),
    ...[-1, 1].map((s) => lump({ size: [0.075, 0.2, 0.2], square: [2.2, 2], at: [s * (0.29 + l * 0.02), 0.27, -0.02], tint: WOOD, mix: '#6b4022', seed: 82 + s, detail: 0.8 })),
    ...[-1, 1].map((s) => lump({ size: [0.04, 0.055, 0.055], at: [s * (0.37 + l * 0.02), 0.27, -0.02], tint: GOLD, detail: 0.4, dents: 0 })),
  ], [
    ...(l > 1 ? [-0.15, 0.15] : [0]).flatMap((x, i) => [
      lump({ size: [0.21 + l * 0.02 - (l > 1 ? 0.06 : 0), 0.34 + l * 0.03, 0.21 + l * 0.02 - (l > 1 ? 0.06 : 0)], square: [3, 2], taper: 0.22, turn: [1.05, 0, 0], at: [x, 0.5, 0.06], tint: '#e2762f', mix: '#f39a4a', seed: 84 + i, dents: 3 }),
      lump({ size: [0.2 - (l > 1 ? 0.04 : 0), 0.06, 0.2 - (l > 1 ? 0.04 : 0)], square: [3, 2], turn: [1.05, 0, 0], at: [x, 0.67, 0.35], tint: '#8f3b1c', seed: 86 }),
      lump({ size: [0.115 - (l > 1 ? 0.02 : 0), 0.05, 0.115 - (l > 1 ? 0.02 : 0)], turn: [1.05, 0, 0], at: [x, 0.7, 0.385], tint: INK, detail: 0.6, dents: 0 }),
      ...(l > 0 ? [lump({ size: [0.225 - (l > 1 ? 0.05 : 0), 0.045, 0.225 - (l > 1 ? 0.05 : 0)], square: [3, 2], turn: [1.05, 0, 0], at: [x, 0.47, 0], tint: GOLD, seed: 88 })] : []),
    ]),
    snake({ points: [[0, 0.42, -0.26], [0.02, 0.62, -0.32], [0.1, 0.7, -0.38]], radius: 0.025, sides: 6, tint: WHITE, dents: 0 }),
  ]],
  bolt: (l) => [[
    pad('#5a3a8a', '#8a5cc4', 91), ...studs(l),
    // 동글납작한 원반을 쌓은 변압기 기둥
    ...Array.from({ length: 3 + l }, (_, i) => lump({ size: [0.3 - i * 0.03, 0.075, 0.3 - i * 0.03], square: [2.4, 2], at: [0, 0.2 + i * 0.125, 0], tint: i % 2 ? '#d9b8f0' : '#8a5cc4', mix: i % 2 ? '#b48ae0' : '#6f45a8', seed: 92 + i, detail: 0.8, dent: 0.03 })),
    ...(l > 0 ? [-1, 1].flatMap((s) => [
      snake({ points: [[s * 0.22, 0.16, 0.18], [s * 0.38, 0.32, 0.2], [s * 0.33, 0.5 + l * 0.05, 0.16]], radius: 0.05, tint: '#5a3a8a', sides: 7, seed: 95 }),
      lump({ size: [0.085, 0.085, 0.085], at: [s * 0.33, 0.56 + l * 0.05, 0.16], tint: '#ffd23f', detail: 0.5, soft: 0.5, seed: 96 }),
    ]) : []),
  ], [
    // 번개 간판
    boltPlateOf(0.42 + l * 0.07, {}).rotateX(-0.4).translate(0, 1.02 + l * 0.2, 0),
  ]],
  sniper: (l) => [[
    pad('#8f2f38', '#c9404a', 101), ...studs(l),
    ...[0.5, 2.6, 4.7].map((a, i) => snake({ points: [[Math.sin(a) * 0.32, 0.1, Math.cos(a) * 0.32], [Math.sin(a) * 0.15, 0.42, Math.cos(a) * 0.15], [0, 0.66 + l * 0.1, 0]], radius: 0.055, tint: WOOD, seed: 102 + i })),
  ], [
    lump({ size: [0.17, 0.15, 0.26], square: 2.8, at: [0, 0.74 + l * 0.1, -0.1], tint: '#c9404a', mix: '#e36a5c', seed: 105 }),
    snake({ points: [[0, 0.76 + l * 0.1, 0], [0, 0.78 + l * 0.1, 0.46 + l * 0.09]], radius: 0.06 + l * 0.008, ends: 0.04, tint: '#3d3a44', seed: 106 }),
    lump({ size: [0.085, 0.085, 0.05], at: [0, 0.78 + l * 0.1, 0.45 + l * 0.09], tint: GOLD, detail: 0.6 }),
    ...(l > 0 ? [lump({ size: [0.065, 0.065, 0.17], square: [2, 2], at: [0, 0.96 + l * 0.1, -0.04], tint: '#3d3a44', detail: 0.7 }), lump({ size: [0.075, 0.075, 0.03], at: [0, 0.96 + l * 0.1, 0.13], tint: '#7cc7e8', soft: 1, detail: 0.6 })] : []),
    // 등 뒤의 과녁판: 위에서도 저격탑임을 알아본다
    ...[[0.23 + l * 0.02, WHITE, 0], [0.15, '#c9404a', 0.03], [0.07, WHITE, 0.06]].map(([r, tint, up], i) => lump({ size: [r, 0.03, r], square: [3, 2], turn: [0.5, 0, 0], at: [0, 0.8 + l * 0.1 + up, -0.33 + up * 0.5], tint, seed: 108 + i, dents: 0 })),
  ]],
}
export function towerModel(key, level) {
  const [body, head] = TOWER_PARTS[key](level)
  return { body: join(body), head: join(head) }
}

/* ── 효과와 소품 ── */
export const pellet = () => lump({ size: [1, 1, 1], tint: '#ffffff', seed: 120, detail: 0.5, dents: 2, dent: 0.16, rough: 0.06, shade: 0.2 })
export const pancake = () => lump({ size: [1, 0.13, 1], square: [2.5, 2], tint: '#ffffff', seed: 123, dents: 4, dent: 0.05, rough: 0.07, freq: 4, shade: 0 })
export const button = () => lump({ size: [1, 0.2, 1], square: [3, 2], tint: '#ffffff', seed: 125, dents: 1, dent: 0.05, rough: 0.012, shade: 0 })
export const stick = () => snake({ points: [[0, 0, -0.5], [0, 0, 0.5]], radius: 1, ends: 0.02, tint: '#ffffff', dents: 0, sides: 7, segments: 4, shade: 0 })
export const boulder = () => lump({ size: [1, 1, 1], tint: '#7a3a22', mix: '#e2762f', seed: 131, dents: 8, dent: 0.16, rough: 0.08, freq: 3 })
export const iceShell = () => join([0, 1, 2, 3].map((i) => crystal(0.75, 0, 1.1 + (i % 2) * 0.5, 0.5, i * 1.57 + 0.4, 140 + i)))
export const swirl = () => snake({ points: Array.from({ length: 15 }, (_, i) => { const a = i * 0.9, r = 0.12 + i * 0.06; return [Math.sin(a) * r, i * -0.012, Math.cos(a) * r] }), radius: 0.12, tint: '#a874d6', mix: '#e3c4f2', segments: 44, sides: 7, ends: 0.05 })
export const boltPlate = () => boltPlateOf(1.05, {}).rotateX(-0.45).translate(0, 1.1, 0)
export const pebble = () => lump({ size: [1, 0.75, 0.95], tint: '#ffffff', seed: 160, detail: 0.45, dents: 1 })
export const flower = () => join([...[0, 1, 2, 3, 4].map((i) => lump({ size: [0.5, 0.2, 0.34], at: [0.55, 0.25, 0], tint: '#ffffff', detail: 0.4, dents: 0, seed: 163 + i }).rotateY(i * 1.257)), lump({ size: [0.33, 0.28, 0.33], at: [0, 0.35, 0], tint: GOLD, detail: 0.45, dents: 0 })])

/** 두 장의 점토 판을 맞댄 박공지붕 */
const roof = (y, r, tint, mix, seed) => join([-1, 1].map((s) => lump({ size: [r * 0.78, 0.075, r * 1.02], square: [4, 5], at: [0, 0, 0], tint, mix, seed: seed + s, dents: 3, dent: 0.025, rough: 0.015 }).rotateZ(-s * 0.72).translate(s * r * 0.5, y + r * 0.42, 0)))
export const house = (wall, tint, mix, seed) => join([
  lump({ size: [0.36, 0.42, 0.36], square: [5, 5], at: [0, 0.4, 0], tint: wall, seed, dents: 3, dent: 0.03 }), roof(0.68, 0.5, tint, mix, seed + 1),
  lump({ size: [0.11, 0.17, 0.05], square: [3, 2], at: [-0.1, 0.22, 0.36], tint: '#6b4022', detail: 0.6 }), lump({ size: [0.075, 0.075, 0.04], square: 3, at: [0.17, 0.46, 0.36], tint: '#ffd76a', soft: 1, detail: 0.5, dents: 0 }),
  lump({ size: [0.07, 0.16, 0.07], square: 3, at: [0.22, 1.1, -0.15], tint: '#9a5a3c', detail: 0.5 }),
])
export const tree = (tint, mix, seed) => join([
  snake({ points: [[0, 0, 0], [0.04, 0.35, 0], [0, 0.7, 0]], radius: 0.1, tint: '#7a4a2a', seed }),
  ...[[0, 0.98, 0, 0.32], [-0.26, 0.76, 0.1, 0.25], [0.27, 0.8, 0.06, 0.24], [0.02, 0.78, 0.26, 0.23], [0.08, 0.8, -0.24, 0.25]].map(([x, y, z, r], i) => lump({ size: [r, r * 0.88, r], at: [x, y, z], tint: i % 2 ? mix : tint, mix: i % 2 ? tint : mix, seed: seed + i, dents: 3, dent: 0.12, detail: 0.7 })),
])
/** 젤리몽이 나오는 점토 통. 뚜껑이 옆에 기대 있다. */
export const tub = () => join([
  lump({ size: [0.62, 0.5, 0.62], square: [6, 2], taper: -0.08, at: [0, 0.5, 0], tint: '#e9b92f', mix: '#e9b92f', seed: 171, dents: 0, rough: 0.004 }),
  lump({ size: [0.54, 0.06, 0.54], at: [0, 0.98, 0], tint: '#5a4a1a', seed: 172, dents: 0 }), lump({ size: [0.4, 0.2, 0.36], at: [0.05, 0.98, 0.02], tint: '#7fbf3f', mix: '#e5558f', soft: 1, seed: 173, dents: 4 }),
])
/** 조각칼과 밀대 */
export const tool = () => join([
  snake({ points: [[0, 0.1, -1.5], [0, 0.1, 0.8]], radius: (t) => 0.1 + Math.sin(t * 3.1) * 0.035, tint: '#b98146', mix: '#9c6832', seed: 181, sides: 10, ends: 0.03 }),
  lump({ size: [0.13, 0.035, 0.42], at: [0, 0.1, 1.15], tint: '#a9a7a2', seed: 182, dents: 0, rough: 0.005 }),
])
export const rollingPin = () => join([
  lump({ size: [0.24, 1.25, 0.24], square: [7, 2], turn: [0, 0, 1.571], at: [0, 0.24, 0], tint: '#c99a5e', mix: '#b98146', seed: 184, dents: 0, rough: 0.004 }),
  ...[-1, 1].map((s) => lump({ size: [0.11, 0.3, 0.11], turn: [0, 0, 1.571], at: [s * 1.5, 0.24, 0], tint: '#8a5a34', seed: 185, dents: 0, detail: 0.7 })),
])

/* ── 화면 단추에 쓰는 점토 그림 ── */
export const ICONS = {
  coin: () => join([lump({ size: [0.8, 0.8, 0.2], square: [2, 3], tint: GOLD, mix: '#ffd76a', seed: 191, dents: 2, dent: 0.03 }), snake({ points: Array.from({ length: 13 }, (_, i) => [Math.sin(i / 12 * 6.283) * 0.56, Math.cos(i / 12 * 6.283) * 0.56, 0.2]), radius: 0.055, ends: 0.01, tint: '#c4820f', segments: 30, sides: 6, dents: 0 }), lump({ size: [0.11, 0.3, 0.08], at: [0, 0, 0.22], tint: '#c4820f', detail: 0.5, dents: 0 })]),
  heart: () => join([-1, 1].map((s) => lump({ size: [0.46, 0.75, 0.34], turn: [0, 0, s * 0.62], at: [s * 0.3, 0, 0], tint: '#d92f45', mix: '#f2705f', soft: 0.5, seed: 193 + s, dents: 1 }))),
  star: () => plate({ outline: Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.42 : 0.86; return [Math.sin(i * 0.6283) * r, Math.cos(i * 0.6283) * r] }), thick: 0.16, bevel: 0.13, tint: '#ffd23f', mix: '#ffad2b', seed: 196 }),
  meteor: () => join([lump({ size: [0.55, 0.55, 0.55], at: [-0.12, -0.15, 0], tint: '#7a3a22', mix: '#e2762f', seed: 131, dents: 5, dent: 0.14 }), ...[[0.32, 0.62, 0.85, '#e2762f'], [0.52, 0.3, 0.8, '#ffb02e'], [0.05, 0.6, 0.55, '#ffb02e']].map(([x, y, h, tint], i) => lump({ size: [0.15, h * 0.5, 0.13], taper: 0.85, turn: [0, 0, -0.75], at: [x, y, -0.1], tint, seed: 205 + i, detail: 0.6, dents: 0 }))]),
  freeze: () => join([0, 1, 2].flatMap((i) => [snake({ points: [[0, -0.8, 0], [0, 0.8, 0]], radius: 0.12, tint: '#dff4f7', mix: '#8fd0e0', soft: 0.6, seed: 208 + i }).rotateZ(i * 1.047), ...[-1, 1].flatMap((s) => [-1, 1].map((d) => snake({ points: [[0, s * 0.42, 0.03], [d * 0.24, s * 0.66, 0.03]], radius: 0.08, tint: '#dff4f7', soft: 0.6, sides: 6, dents: 0 }).rotateZ(i * 1.047)))])),
  confuse: () => swirl().rotateX(1.571).scale(0.88, 0.88, 0.88),
  thunder: () => boltPlateOf(1, {}),
}
