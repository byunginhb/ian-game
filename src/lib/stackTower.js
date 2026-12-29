/** 스택 타워 규칙: 크레인이 앞뒤·좌우로 번갈아 실어 오는 층을 내려놓는다. 그림은 모른다. */
import { localize } from './locale.js'

export const FULL = 200 // 1층의 가로·세로
export const FLOOR_H = 48
export const PERFECT = 8 // 이만큼 어긋난 것까지는 딱 맞은 것으로 친다.
export const GROW_STREAK = 3
export const GROW = 16
export const SWING = 235
export const HOIST = 74 // 크레인이 들고 있는 높이

/** 층마다 다른 가게. icon은 stackShops.js가 그린다. */
export const SHOPS = [
  { icon: 'snack', name: localize('꼬마 분식', 'Tteokbokki'), sign: '#d8232a', ink: '#ffffff' },
  { icon: 'taekwondo', name: localize('번개 태권도', 'Taekwondo'), sign: '#14499c', ink: '#ffffff' },
  { icon: 'piano', name: localize('도레미 피아노', 'Piano School'), sign: '#fdfdf8', ink: '#22242c' },
  { icon: 'bakery', name: localize('모락모락 빵집', 'Bakery'), sign: '#7a4420', ink: '#ffe6a8' },
  { icon: 'stationery', name: localize('알록달록 문구', 'Stationery'), sign: '#ffc61a', ink: '#c3201f' },
  { icon: 'hair', name: localize('싹둑 미용실', 'Hair Salon'), sign: '#e8478b', ink: '#ffffff' },
  { icon: 'dentist', name: localize('하얀이 치과', 'Dentist'), sign: '#0a8f8c', ink: '#ffffff' },
  { icon: 'comics', name: localize('뒹굴 만화방', 'Comic Cafe'), sign: '#ff7a1a', ink: '#23180d' },
  { icon: 'flowers', name: localize('봄날 꽃집', 'Flower Shop'), sign: '#1d7a45', ink: '#fff5c8' },
  { icon: 'glasses', name: localize('또렷 안경', 'Optician'), sign: '#1c2f6b', ink: '#ffd53d' },
  { icon: 'pool', name: localize('첨벙 수영장', 'Swimming Pool'), sign: '#0f9bd7', ink: '#ffffff' },
  { icon: 'books', name: localize('책벌레 서점', 'Bookshop'), sign: '#5c2f7d', ink: '#ffffff' },
  { icon: 'cat', name: localize('야옹 카페', 'Cat Cafe'), sign: '#f6e3c3', ink: '#8a3c12' },
  { icon: 'bikes', name: localize('따르릉 자전거', 'Bike Shop'), sign: '#7bc51f', ink: '#17320a' },
]

export const speedAt = (floor) => Math.min(470, 215 + floor * 6)
/** 크레인의 왕복 운동. 양 끝에서 부드럽게 되돌아온다. */
export const swingAt = (time, speed) => -SWING * Math.cos((time * speed) / SWING)

export function createStack({ random = Math.random } = {}) {
  let bag = []
  const nextShop = () => {
    if (!bag.length) bag = SHOPS.map((_, i) => i).sort(() => random() - 0.5)
    return bag.pop()
  }
  const game = {
    floors: [{ x: 0, z: 0, w: FULL, d: FULL, shop: 0, cutW: 0, cutD: 0 }],
    moving: null, height: 0, streak: 0, perfects: 0, bestStreak: 0, over: false, time: 0,
  }
  bag = SHOPS.map((_, i) => i).slice(1).sort(() => random() - 0.5)

  function lift() {
    const top = game.floors.at(-1), floor = game.floors.length
    game.moving = { axis: floor % 2 ? 'x' : 'z', offset: -SWING, w: top.w, d: top.d, shop: nextShop(), born: game.time, speed: speedAt(floor) }
  }

  game.step = (dt) => {
    game.time += dt
    if (game.moving) game.moving.offset = swingAt(game.time - game.moving.born, game.moving.speed)
  }

  /** 층을 놓는다. 어긋난 만큼 잘린 조각과 결과를 돌려준다. */
  game.drop = () => {
    const { moving } = game
    if (game.over || !moving) return null
    const top = game.floors.at(-1), { axis, offset, shop } = moving
    const side = axis === 'x' ? 'w' : 'd', size = top[side], waited = game.time - moving.born
    // 두 번 톡톡 누른 손가락은 봐준다. 새 층이 건물 위로 처음 들어오기 전에는 놓이지 않는다.
    const arriving = offset < 0 && -offset >= size - 3 && waited * moving.speed < SWING * Math.PI * 0.5
    if (waited < 0.25 || arriving) return null
    const base = { x: top.x, z: top.z, w: top.w, d: top.d, shop, cutW: 0, cutD: 0 }
    game.moving = null
    if (Math.abs(offset) >= size - 3) {
      game.over = true
      return { type: 'miss', cut: { ...base, [axis]: top[axis] + offset }, axis }
    }
    if (Math.abs(offset) <= PERFECT) {
      game.streak++; game.perfects++
      game.bestStreak = Math.max(game.bestStreak, game.streak)
      // 세 번 연달아 맞추면 좁아진 쪽부터 넓어진다.
      const grows = game.streak % GROW_STREAK === 0 && Math.min(base.w, base.d) < FULL
      const placed = grows ? { ...base, w: Math.min(FULL, base.w + GROW), d: Math.min(FULL, base.d + GROW) } : base
      game.floors = [...game.floors, placed]; game.height++
      lift()
      return { type: 'perfect', placed, streak: game.streak, grows }
    }
    game.streak = 0
    const kept = size - Math.abs(offset), sign = Math.sign(offset)
    // cutW·cutD: 원래 벽에서 왼쪽(또는 뒤쪽)이 잘려 나간 길이. 간판도 그만큼 잘린다.
    const cutKey = axis === 'x' ? 'cutW' : 'cutD'
    const placed = { ...base, [axis]: top[axis] + offset / 2, [side]: kept, [cutKey]: offset < 0 ? -offset : 0 }
    const cut = { ...base, [axis]: top[axis] + offset / 2 + sign * size / 2, [side]: Math.abs(offset), [cutKey]: offset < 0 ? 0 : kept }
    game.floors = [...game.floors, placed]; game.height++
    lift()
    return { type: 'cut', placed, cut, axis, sign }
  }
  lift()
  return game
}
