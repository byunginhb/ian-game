export const LANES = [0, 1, 2]
export const AMMO_LIMIT = 3
export const CHARGE_LIMIT = 5

export const MODES = {
  child: { name: '아이', health: 6, warning: 260, bonusBossEnergy: 0 },
  adult: { name: '어른', health: 4, warning: 0, bonusBossEnergy: 12 },
}

const cover = (art, name, max, tint) => ({ art, name, max, tint })
const attack = (name, shape, damage, warning, splash = damage) => ({ name, shape, damage, warning, splash })

export const ARENAS = [
  {
    id: 'ice', number: '01', name: '얼음 동굴', icon: '❄', accent: '#9cf1ff', base: '#122939',
    hint: '얼음 바닥에서는 이동이 조금 느려요. 금이 간 엄폐물부터 피하세요.',
    health: 64, travel: 400, rebuild: 4050, rest: 1460,
    covers: [cover('snow-rock', '눈바위', 3), cover('igloo', '얼음집', 3), cover('glass-ice', '서리 방벽', 2)],
    attacks: [attack('얼음 탄', 'aimed', 1, 890), attack('얼음 파편', 'wedge', 2, 1080, 1),
      attack('얼음 탄', 'aimed', 2, 860)],
  },
  {
    id: 'fire', number: '02', name: '불꽃 계곡', icon: '♨', accent: '#ffb388', base: '#382321',
    hint: '불꽃 물결은 세 곳을 모두 덮어요. 버틸 수 있는 엄폐물을 남겨 두세요.',
    health: 76, travel: 290, rebuild: 4600, rest: 1470,
    covers: [cover('basalt', '검은 용암석', 4), cover('lava-rock', '불씨 바위', 2), cover('sandstone', '잿빛 바위', 3, 'ash')],
    attacks: [attack('용암 탄', 'aimed', 2, 910), attack('불꽃 물결', 'all', 1, 1250),
      attack('불씨 연사', 'split', 1, 900)],
  },
  {
    id: 'wood', number: '03', name: '나무 숲', icon: '✿', accent: '#c7f797', base: '#1c332a',
    hint: '덩굴은 여러 곳을 동시에 휘감지만, 나무와 덤불은 빠르게 다시 자라요.',
    health: 88, travel: 270, rebuild: 3000, rest: 1310,
    covers: [cover('bush', '가시 덤불', 2), cover('log', '속 빈 통나무', 3), cover('stump', '뿌리 그루터기', 3)],
    attacks: [attack('씨앗 탄', 'aimed', 2, 870), attack('덩굴 포위', 'split', 2, 1000, 1),
      attack('돌풍 파편', 'wedge', 2, 1020, 1)],
  },
  {
    id: 'earth', number: '04', name: '흙바위 협곡', icon: '◆', accent: '#ffcf8c', base: '#382d28',
    hint: '협곡의 쌍바위는 멀리 떨어진 곳도 노려요. 붉은 표시가 없는 곳으로 옮기세요.',
    health: 104, travel: 310, rebuild: 3850, rest: 1220,
    covers: [cover('sandstone', '사암 방벽', 4), cover('burrow', '흙굴', 3), cover('pebbles', '겹돌 방벽', 2)],
    attacks: [attack('낙석', 'aimed', 2, 860), attack('땅울림', 'all', 1, 1110),
      attack('쌍바위 낙하', 'split', 3, 1130, 1), attack('절벽 파편', 'wedge', 2, 940, 1)],
  },
]

const FIRST_WINDUP = 1950
const BOSS_FLIGHT = 410
const BOSS_RECOVERY = 990
const RELOAD = 1480
const THROW_COOLDOWN = 680

export function startBattle(arena, mode, now) {
  const rule = MODES[mode]
  const bossEnergy = arena.health + rule.bonusBossEnergy
  return {
    arena,
    mode,
    now,
    phase: 'fight',
    player: rule.health,
    maxPlayer: rule.health,
    boss: bossEnergy,
    maxBoss: bossEnergy,
    lane: 1,
    travel: null,
    covers: arena.covers.map((material) => ({ ...material, hp: material.max, rebuildAt: null })),
    ammo: AMMO_LIMIT,
    charge: 0,
    readyAt: now,
    reloadAt: null,
    projectiles: [],
    volley: 0,
    attack: null,
    attackAt: now + FIRST_WINDUP,
    recoverUntil: now,
    effects: [],
    serial: 0,
    stats: { shots: 0, hits: 0, blocks: 0, dodges: 0, damage: 0, rebuilt: 0, powerHits: 0 },
  }
}

function effect(battle, kind, lane = null, amount = null, duration = 780) {
  const id = battle.serial + 1
  return {
    ...battle,
    serial: id,
    effects: [...battle.effects, { id, kind, lane, amount, at: battle.now, until: battle.now + duration }],
  }
}

function otherTarget(battle, lane) {
  const options = LANES.filter((neighbor) => neighbor !== lane)
  if (lane === 1) return options[battle.volley % options.length]
  return 2 - lane
}

function windUp(battle) {
  const { arena, mode, now, volley } = battle
  const pattern = arena.attacks[volley % arena.attacks.length]
  const marked = battle.travel?.to ?? battle.lane
  const desperate = battle.boss <= battle.maxBoss / 2
  const warning = pattern.warning + MODES[mode].warning - (desperate ? 125 : 0)
  const hits = LANES.map((lane) => {
    if (lane === marked) return pattern.damage
    if (pattern.shape === 'all' || (pattern.shape === 'wedge' && Math.abs(lane - marked) === 1) ||
      (pattern.shape === 'split' && lane === otherTarget(battle, marked))) return pattern.splash
    return 0
  })
  return {
    ...battle,
    volley: volley + 1,
    attackAt: null,
    attack: { id: volley, name: pattern.name, started: now, castAt: now + warning, impactAt: now + warning + BOSS_FLIGHT, hits },
  }
}

function landAttack(battle) {
  const { attack, arena, now } = battle
  const progress = battle.travel ? (arena.travel - (battle.travel.at - now)) / arena.travel : 0
  const playerLane = battle.travel ? Math.round(battle.lane + (battle.travel.to - battle.lane) * progress) : battle.lane
  const marked = attack.hits[playerLane] > 0
  const protectedByCover = marked && !battle.travel && battle.covers[playerLane].hp > 0
  const damaged = marked && !protectedByCover
  const player = battle.player - Number(damaged)
  let next = {
    ...battle,
    player,
    phase: player <= 0 ? 'lost' : 'fight',
    attack: null,
    attackAt: now + arena.rest - (battle.boss <= battle.maxBoss / 2 ? 245 : 0),
    recoverUntil: now + BOSS_RECOVERY,
    charge: Math.min(CHARGE_LIMIT, battle.charge + Number(protectedByCover)),
    stats: {
      ...battle.stats,
      blocks: battle.stats.blocks + Number(protectedByCover),
      dodges: battle.stats.dodges + Number(!marked),
      damage: battle.stats.damage + Number(damaged),
    },
  }
  const covers = battle.covers.map((slot, lane) => {
    const hit = attack.hits[lane]
    if (!hit) return slot
    if (!slot.hp) {
      next = effect(next, 'ground', lane)
      return slot
    }
    const hp = Math.max(0, slot.hp - hit)
    next = effect(next, hp ? 'coverHit' : 'break', lane, slot.hp - hp)
    return { ...slot, hp, rebuildAt: hp ? null : now + arena.rebuild + lane * 210 }
  })
  next = { ...next, covers }
  if (damaged) next = effect(next, 'hurt', playerLane, null, 950)
  if (next.covers.every((slot) => !slot.hp)) {
    const first = next.covers.reduce((best, slot, lane, slots) => slot.rebuildAt < slots[best].rebuildAt ? lane : best, 0)
    next.covers = next.covers.map((slot, lane) => lane === first ? { ...slot, rebuildAt: Math.min(slot.rebuildAt, now + 1800) } : slot)
  }
  if (protectedByCover || !marked) next = effect(next, protectedByCover ? 'block' : 'dodge', playerLane, null, 1150)
  return next
}

function landBomb(battle) {
  const [bomb, ...projectiles] = battle.projectiles
  const open = battle.now < battle.recoverUntil
  const damage = (bomb.power ? 14 : 5) + (open ? 3 : 0)
  const boss = Math.max(0, battle.boss - damage)
  let next = effect({
    ...battle,
    boss,
    projectiles,
    phase: boss ? 'fight' : 'won',
    attack: boss ? battle.attack : null,
    charge: Math.min(CHARGE_LIMIT, battle.charge + Number(!bomb.power)),
    stats: { ...battle.stats, hits: battle.stats.hits + 1, powerHits: battle.stats.powerHits + Number(bomb.power) },
  }, bomb.power ? 'powerHit' : open ? 'critical' : 'bossHit', null, damage)
  if (battle.boss > battle.maxBoss / 2 && boss > 0 && boss <= battle.maxBoss / 2) next = effect(next, 'rage', null, null, 1350)
  return next
}

function rebuildCover(battle, lane) {
  return effect({
    ...battle,
    covers: battle.covers.map((slot, index) => index === lane ? { ...slot, hp: slot.max, rebuildAt: null } : slot),
    stats: { ...battle.stats, rebuilt: battle.stats.rebuilt + 1 },
  }, 'rebuild', lane, null, 1000)
}

function settleNext(battle, at, event, lane) {
  const current = { ...battle, now: at }
  switch (event) {
    case 'move': return { ...current, lane: current.travel.to, travel: null }
    case 'rebuild': return rebuildCover(current, lane)
    case 'bomb': return landBomb(current)
    case 'impact': return landAttack(current)
    case 'windup': return windUp(current)
    case 'reload': {
      const ammo = current.ammo + 1
      return { ...current, ammo, reloadAt: ammo < AMMO_LIMIT ? at + RELOAD : null }
    }
    default: return current
  }
}

// Advance events in timestamp order. At a shared timestamp, moving or rebuilding
// completes before the incoming attack, and an already airborne bomb can win first.
export function advanceBattle(battle, now) {
  if (battle.phase !== 'fight' || now < battle.now) return battle
  let next = battle
  while (next.phase === 'fight') {
    const candidates = [
      ['move', next.travel?.at],
      ...next.covers.map((slot, lane) => ['rebuild', slot.rebuildAt, lane]),
      ['bomb', next.projectiles[0]?.at],
      ['impact', next.attack?.impactAt],
      ['windup', next.attackAt],
      ['reload', next.reloadAt],
    ]
    const due = candidates.reduce((earliest, candidate) =>
      candidate[1] != null && candidate[1] <= now && (!earliest || candidate[1] < earliest[1]) ? candidate : earliest, null)
    if (!due) break
    next = settleNext(next, due[1], due[0], due[2])
  }
  const time = next.phase === 'fight' ? now : next.now
  return { ...next, now: time, effects: next.effects.filter((item) => item.until > time) }
}

export function canThrow(battle, power = false) {
  return battle.phase === 'fight' && !battle.travel && battle.covers[battle.lane].hp > 0 &&
    battle.now >= battle.readyAt && (power ? battle.charge >= CHARGE_LIMIT : battle.ammo > 0)
}

export function actInBattle(battle, action) {
  const next = advanceBattle(battle, action.now)
  if (next.phase !== 'fight') return next
  if (action.type === 'move') {
    if (!LANES.includes(action.lane) || action.lane === next.lane || next.travel) return next
    return {
      ...next,
      travel: { from: next.lane, to: action.lane, at: next.now + next.arena.travel },
    }
  }
  const power = action.type === 'power'
  if ((action.type !== 'throw' && !power) || !canThrow(next, power)) return next
  const id = next.serial + 1
  const projectile = { id, power, lane: next.lane, at: next.now + (power ? 560 : 510) }
  return {
    ...effect(next, 'throw', next.lane, Number(power), 430),
    ammo: power ? next.ammo : next.ammo - 1,
    charge: power ? 0 : next.charge,
    readyAt: next.now + THROW_COOLDOWN,
    reloadAt: power ? next.reloadAt : next.reloadAt ?? next.now + RELOAD,
    projectiles: [...next.projectiles, projectile],
    stats: { ...next.stats, shots: next.stats.shots + 1 },
  }
}

export function battleMedals(battle) {
  if (battle.phase !== 'won') return 0
  return 1 + Number(battle.player >= Math.ceil(battle.maxPlayer / 2)) + Number(battle.stats.damage === 0)
}
