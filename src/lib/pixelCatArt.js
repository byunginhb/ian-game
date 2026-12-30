/** 도트 그림 원본. 글자 하나가 점 하나이고, 점은 모두 서른두 색 팔레트에서만 고른다. */
export const PALETTE = {
  k: '#1b1a2e', w: '#f7f3e3', o: '#f0853a', O: '#bb4a2c', c: '#ffdba3', r: '#dc3b4d', R: '#8a2140',
  y: '#ffd43d', Y: '#d8932a', g: '#61b548', G: '#2f7d4b', d: '#1c4a42', l: '#b2de5e', b: '#4486dc', B: '#284f96',
  n: '#1e2857', i: '#a5e1f2', I: '#e2f8fb', s: '#f3d391', S: '#dca85c', t: '#a5683c', T: '#6a3c2e',
  e: '#98a1b0', E: '#5f6a80', h: '#ced4da', p: '#8f5fbd', P: '#50367c', m: '#ec74ac', u: '#33394f', q: '#4fc3a8',
}

/** 치즈 고양이. 앞·뒤 모습은 좌우로 뒤집어 두 번째 걸음을 만든다. */
const EARS = ['................', '..kk........kk..', '..kok......kok..', '..komkkkkkkmok..', '..kooOoOOoOook..']
const CHIN = ['..koookmmkoook..', '...kooowwoook...', '....krryyrrk....', '...koooccoook...', '...kooccccook...']
const STEP = ['...kookcckkk....', '...kkkk.........', '................']
const SIT = ['...kwwkcckwwk...', '....kkkkkkkk....', '................']
export const CAT = {
  down: [...EARS, '..kokkooookkok..', '..kowkoooowkok..', '..kokkooookkok..', ...CHIN, ...STEP],
  idle: [...EARS, '..kokkooookkok..', '..kowkoooowkok..', '..kokkooookkok..', ...CHIN, ...SIT],
  blink: [...EARS, '..kooooooooook..', '..kooooooooook..', '..kokkooookkok..', ...CHIN, ...SIT],
  happy: [...EARS, '..kooooooooook..', '..kokooooookok..', '..kkokooookokk..', ...CHIN, ...SIT],
  dizzy: [...EARS, '..kkokooookokk..', '..kokooooookok..', '..kkokooookokk..', ...CHIN, ...SIT],
  up: [
    '................', '..kk........kk..', '..kok......kok..', '..kookkkkkkook..', '..kooooooooook..', '..koOooOOooOok..', '..kooooooooook..', '..koOooOOooOok..',
    '..kooooooooook..', '...kooooooook...', '....krrrrrrk....', '...koookkoook...', '...kookOOkook...', '...kookookkk....', '...kkkkkk.......', '................',
  ],
  rightA: [
    '................', '.....kk......kk.', '.....kok....kok.', '.....kookkkkook.', 'kk...koOoOOooook', 'kok..kooookkookk', 'kok..koooowkookk', 'koOk.kOoookkookk',
    '.kok.kOooooookmk', '.kookkooooooowk.', '..kookrrrrrryk..', '...koOooOooook..', '...koooooocck...', '...kookkkkook...', '...kkk....kkk...', '................',
  ],
  rightB: [
    '.....kk......kk.', '.....kok....kok.', '.....kookkkkook.', 'kk...koOoOOooook', 'kok..kooookkookk', 'kok..koooowkookk', 'koOk.kOoookkookk', '.kok.kOooooookmk',
    '.kookkooooooowk.', '..kookrrrrrryk..', '...koOooOooook..', '...koooooocck...', '....kookookk....', '.....kkkkk......', '................', '................',
  ],
}

export const STAR = [
  '.......kk.......', '......kyyk......', '......kyyk......', '.kkkkkkyykkkkkk.', '.kyyyyywwyyyyyk.', '..kyyywyyyyyyk..', '...kyyyyyyyyk...', '....kyyyyyyk....',
  '....kyyyyyyk....', '...kyyyyyyyyk...', '...kyyYkkYyyk...', '..kyYkk..kkYyk..', '..kkk......kkk..', '................', '................', '................',
]
export const GEM = [
  '................', '................', '....kkkkkkkk....', '...kwwmmrrRRk...', '..kwwmmmrrrRRk..', '..kkkkkkkkkkkk..', '..kwmmmrrrrRRk..', '...kwmmrrrRRk...',
  '....kwmrrRRk....', '.....kmrrRk.....', '......krRk......', '.......kk.......', '................', '................', '................', '................',
]
const HOUSE = [
  '.....kkkkkkkkkkkkkk.....', '....krrrrrrrrrrrrrrk....', '...krrmrrrmrrrmrrrrrk...', '..krrrrrrrrrrrrrrrrrrk..', '.krrrmrrrmrrrmrrrmrrrRk.', 'krrrrrrrrrrrrrrrrrrrrRRk',
  'kRRRRRRRRRRRRRRRRRRRRRRk', '.kkkkkkkkkkkkkkkkkkkkkk.', '..kwwwwwwwwwwwwwwwwwck..', '..kwkkkkkkwwwwkkkkkwck..', '..kwkiibbkwwwkttttkwck..', '..kwkiibbkwwwkttttkwck..',
  '..kwkkkkkkwwwkttttkwck..', '..kwkbbbbkwwwkttytkwck..', '..kwkkkkkkwwwkttttkwck..', '..kcccccccccckttttkcck..', '..kkkkkkkkkkkkkkkkkkkk..',
]

/* ── 덩어리로 된 것(나무, 바위, 얼음)은 구의 명암을 네 단계 색과 격자 무늬로 끊어 찍는다. ── */
const DITHER = [[0, 0.5], [0.75, 0.25]]
const blank = (w, h) => Array.from({ length: h }, () => Array(w).fill('.'))
const put = (grid, x, y, mark) => { if (grid[y]?.[x] !== undefined) grid[y][x] = mark }
const box = (grid, x, y, w, h, mark) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(grid, i, j, mark) }
const shade = (ramp, light, x, y) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length + DITHER[y & 1][x & 1] * 0.8 - 0.4)))]
/** ramp는 어두운 색부터. 빛은 왼쪽 위에서 온다. */
function ball(grid, cx, cy, rx, ry, ramp) {
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) {
    const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry
    if (u * u + v * v <= 1) put(grid, x, y, shade(ramp, 0.5 - (u * 0.34 + v * 0.42), x, y))
  }
}
function outline(grid, mark = 'k') {
  const base = grid.map((row) => [...row]), solid = (x, y) => base[y]?.[x] !== undefined && base[y][x] !== '.'
  base.forEach((row, y) => row.forEach((cell, x) => { if (cell === '.' && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) grid[y][x] = mark }))
  return grid.map((row) => row.join(''))
}

function bush(flower) {
  const g = blank(16, 16)
  ball(g, 5, 9.5, 4, 4.2, 'dGgl'); ball(g, 11, 9.5, 4, 4.2, 'dGgl'); ball(g, 8, 6.5, 4.6, 4.6, 'dGgl'); box(g, 3, 12, 10, 2, 'G')
  for (const [x, y] of [[5, 5], [10, 7], [4, 10], [11, 11]]) { put(g, x, y, flower); put(g, x + 1, y, flower); put(g, x, y + 1, flower); put(g, x + 1, y + 1, 'w') }
  return outline(g)
}
function tree(ramp, trunk = 'tT') {
  const g = blank(16, 26)
  box(g, 6, 18, 4, 7, trunk[0]); box(g, 9, 18, 1, 7, trunk[1])
  ball(g, 8, 13, 6.8, 6.2, ramp); ball(g, 8, 7, 5.6, 5.6, ramp)
  return outline(g)
}
function pine(ramp) {
  const g = blank(16, 28)
  box(g, 7, 22, 3, 5, 'T')
  for (const [top, height, half] of [[13, 10, 7], [7, 9, 5.6], [1, 8, 4.2]]) for (let y = 0; y < height; y++) {
    const wide = Math.round((y / height) * half + 0.4)
    for (let x = -wide; x <= wide; x++) put(g, 8 + x, top + y, shade(ramp, 0.62 - (x / half) * 0.35 - (y / height) * 0.3, x + 8, y))
  }
  return outline(g)
}
function cactus() {
  const g = blank(16, 16)
  const arm = (x, y, w, h) => { box(g, x, y, w, h, 'g'); box(g, x + w - 1, y, 1, h, 'G'); box(g, x, y, 1, h, 'l') }
  arm(6, 1, 5, 14); arm(2, 5, 3, 5); box(g, 3, 8, 4, 2, 'g'); arm(12, 3, 3, 6); box(g, 10, 7, 4, 2, 'G')
  for (const [x, y] of [[8, 3], [7, 6], [9, 8], [8, 11], [3, 6], [13, 5]]) put(g, x, y, 'w')
  box(g, 7, 0, 3, 1, 'm')
  return outline(g)
}
function boulder(ramp, h = 16) {
  const g = blank(16, h)
  ball(g, 6, h - 6, 5.2, 5, ramp); ball(g, 10.5, h - 5, 4.6, 4.2, ramp); box(g, 2, h - 3, 12, 2, ramp[1])
  return outline(g)
}
function mushroom(cap) {
  const g = blank(16, 16)
  box(g, 6, 8, 5, 6, 'w'); box(g, 9, 8, 2, 6, 's')
  for (let y = 1; y < 9; y++) for (let x = 1; x < 15; x++) { const u = (x + 0.5 - 8) / 7, v = (y - 9) / 8; if (u * u + v * v <= 1) put(g, x, y, shade(cap, 0.62 - u * 0.4 - (v + 1) * 0.12, x, y)) }
  for (const [x, y] of [[4, 5], [8, 2], [11, 5]]) box(g, x, y, 2, 2, 'w')
  box(g, 5, 9, 1, 1, 's')
  return outline(g)
}
function crystal(h = 16) {
  const g = blank(16, h)
  const spike = (cx, top, half) => {
    for (let y = top; y < h - 1; y++) {
      const wide = Math.min(half, (y - top) * 0.7)
      for (let x = Math.ceil(cx - wide); x <= cx + wide; x++) put(g, x, y, x < cx - 1 ? 'I' : x <= cx ? 'i' : x < cx + wide - 0.6 ? 'b' : 'B')
    }
  }
  spike(3, h - 9, 2); spike(12, h - 11, 2); spike(8, 1, 3.4)
  return outline(g)
}
function pillar() {
  const g = blank(16, 16)
  box(g, 1, 1, 14, 14, 'E')
  for (let row = 0; row < 3; row++) {
    const y = 1 + row * 5, shift = row % 2 ? 4 : 0
    box(g, 1, y, 14, 1, row ? 'e' : 'h'); box(g, 1, y + 4, 14, 1, 'u')
    for (let x = 1 + shift; x < 15; x += 7) { box(g, x, y, 1, 5, 'u'); put(g, x + 1, y + 1, 'e') }
  }
  return outline(g)
}
function crate(light) {
  const g = blank(16, 16)
  box(g, 1, 1, 14, 14, 'e'); box(g, 1, 1, 14, 2, 'h'); box(g, 1, 13, 14, 2, 'E'); box(g, 13, 2, 2, 12, 'E')
  box(g, 3, 4, 9, 5, 'u'); box(g, 4, 5, 3, 1, light); box(g, 4, 7, 6, 1, 'q'); box(g, 3, 10, 2, 2, light); box(g, 6, 10, 2, 2, 'y'); box(g, 9, 10, 2, 2, 'r')
  return outline(g)
}
function torch(flame) {
  const g = blank(16, 26)
  box(g, 0, 0, 16, 26, 'E')
  for (let row = 0; row < 5; row++) { box(g, 0, row * 5 + 4, 16, 1, 'u'); for (let x = row % 2 ? 4 : 0; x < 16; x += 8) box(g, x, row * 5, 1, 5, 'u') }
  box(g, 7, 13, 3, 6, 'T'); box(g, 6, 12, 5, 2, 't')
  for (const [x, y, w, h, mark] of flame) box(g, x, y, w, h, mark)
  return g.map((row) => row.join(''))
}
function planet() {
  const g = blank(24, 20)
  ball(g, 12, 10, 8, 8, 'Ppmc')
  for (let x = 0; x < 24; x++) { const y = Math.round(10 + (x - 12) * -0.25); if (x < 5 || x > 18 || y > 9) { put(g, x, y, 'y'); put(g, x, y + 1, 'Y') } }
  return outline(g)
}
const rocket = () => {
  const g = blank(16, 26)
  ball(g, 8, 11, 4, 10, 'Ehww'); box(g, 5, 12, 7, 7, 'h'); box(g, 10, 10, 2, 10, 'e'); box(g, 3, 15, 2, 6, 'r'); box(g, 12, 15, 2, 6, 'R'); box(g, 6, 19, 5, 2, 'E')
  ball(g, 8.5, 10, 2, 2, 'Bbi'); box(g, 7, 1, 3, 3, 'r'); box(g, 7, 21, 3, 2, 'y'); box(g, 8, 23, 1, 2, 'o')
  return outline(g)
}

/**
 * 월드마다 바뀌는 것: ground 바깥 땅 [바탕, 무늬, 무늬], tile 길 [밝은 칸, 어두운 칸, 옆면, 가장자리], wall 벽, scenery 바깥 물건.
 * speck은 바깥 땅에 찍는 무늬 모양이다.
 */
export const WORLD_ART = [
  { ground: ['g', 'l', 'G'], speck: 'grass', tile: ['c', 's', 't', 'T'], wall: [bush('y')], scenery: [[tree('dGgl')], [HOUSE], [bush('m')], [tree('dGgl')]] },
  { ground: ['S', 's', 't'], speck: 'dune', tile: ['c', 's', 't', 'T'], wall: [cactus()], scenery: [[boulder('TtSs')], [cactus()], [boulder('TtSs', 20)]] },
  { ground: ['d', 'G', 'k'], speck: 'grass', tile: ['g', 'G', 'd', 'k'], wall: [mushroom('RRrr')], scenery: [[pine('kdGg')], [mushroom('PPpp')], [pine('dGgg')]] },
  { ground: ['n', 'B', 'u'], speck: 'crack', tile: ['I', 'i', 'b', 'B'], wall: [crystal()], scenery: [[crystal(24)], [boulder('nBbi')], [crystal(20)]] },
  { ground: ['u', 'E', 'k'], speck: 'brick', tile: ['h', 'e', 'E', 'u'], wall: [pillar()], scenery: [[torch([[7, 7, 3, 5, 'o'], [8, 5, 1, 6, 'y'], [8, 9, 1, 3, 'w']]), torch([[7, 8, 3, 4, 'o'], [7, 6, 1, 3, 'y'], [8, 8, 2, 3, 'y']])], [pillar()]] },
  { ground: ['k', 'w', 'p'], speck: 'star', tile: ['E', 'u', 'P', 'p'], wall: [crate('l'), crate('r')], scenery: [[planet()], [rocket()], [crate('l'), crate('r')]] },
]

const ARROW = ['...ww....', '...www...', 'wwwwwww..', 'wwwwwwww.', 'wwwwwww..', '...www...', '...ww....']
export const ARROWS = { right: ARROW, left: ARROW.map((row) => [...row].reverse().join('')), down: turn(ARROW), up: turn(ARROW).reverse() }
function turn(rows) { return Array.from({ length: 9 }, (_, y) => rows.map((row) => row[y]).join('')) }
export const DIR_INK = { up: 'b', right: 'O', down: 'G', left: 'p' }
/** 3x5 작은 숫자. */
export const TINY = { 2: ['www', '..w', 'www', 'w..', 'www'], 3: ['www', '..w', '.ww', '..w', 'www'] }
export const SMALL_STAR = ['....y....', '....y....', '...yyy...', 'yyyyyyyyy', '.yyyyyyy.', '..yyyyy..', '..yy.yy..', '.yy...yy.']

export function checkArt() {
  const problems = [], all = { ...CAT, STAR, GEM, HOUSE, SMALL_STAR, ...ARROWS }
  WORLD_ART.forEach((world, i) => [world.wall, ...world.scenery].forEach((frames, j) => frames.forEach((rows, k) => { all[`world${i}-${j}-${k}`] = rows })))
  for (const [name, rows] of Object.entries(all)) rows.forEach((row, y) => {
    if (row.length !== rows[0].length) problems.push(`${name} ${y}줄: ${row.length}칸`)
    for (const mark of row) if (mark !== '.' && !PALETTE[mark]) problems.push(`${name} ${y}줄: 없는 색 ${mark}`)
  })
  return problems
}
