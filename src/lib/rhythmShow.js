/** 콘서트 연출 규칙: 악보에서 조명 큐를 뽑고, 콤보로 관객석을 채운다. 그림은 모른다. */

// 곡마다 조명 두 색과 무대 구조물. 세트 그림은 rhythmSets.js에 있다.
export const SHOWS = {
  saints: { colors: ['#ffb12e', '#1fcf86'], set: 'arch' },
  'raining-tacos-original': { colors: ['#ffc62e', '#1cc4bb'], set: 'bulbs' },
  'wheels-bus': { colors: ['#ffe04a', '#3fa9ff'], set: 'rings' },
  'mario-theme': { colors: ['#ff5140', '#5cc4ff'], set: 'steps' },
  'bowser-castle': { colors: ['#ff5a1c', '#fff0d2'], set: 'pillars' },
  'oh-susanna': { colors: ['#ff9242', '#28cdb6'], set: 'truss' },
  'ball-game': { colors: ['#59dd68', '#fff0c4'], set: 'floodlights' },
  sunshine: { colors: ['#ffd046', '#ff7852'], set: 'sun' },
  'this-land': { colors: ['#94dd4a', '#4a9dff'], set: 'horizon' },
  mountain: { colors: ['#ff6a45', '#82f0d0'], set: 'peaks' },
  'yankee-doodle': { colors: ['#ff4650', '#5b8dff'], set: 'bars' },
  'ode-to-joy': { colors: ['#ffe6b4', '#4fd2ff'], set: 'pipes' },
  'o-canada': { colors: ['#ff3a34', '#eef4ff'], set: 'wings' },
  'jingle-bells': { colors: ['#a6e6ff', '#ff5b46'], set: 'snow' },
}

// 빛이 확 밝아지는 간격. 1초에 세 번을 넘지 않게 한다.
export const PULSE_GAP = 350

/** 너무 촘촘한 큐를 솎아 낸다. 남은 큐는 악보의 원래 시각 그대로다. */
export function limitPulses(times, gap = PULSE_GAP) {
  const kept = []
  for (const time of times) if (!kept.length || time - kept.at(-1) >= gap) kept.push(time)
  return kept
}

/** 악보 → 조명 큐. 시각은 모두 노래 시계(ms)다. */
export function buildShow(chart, meter = 4) {
  const { notes, backing, beatMs } = chart
  const end = chart.duration ?? (notes.length ? notes.at(-1).time + beatMs : 0)
  const kicks = backing.filter((event) => event.kind === 'kick' || event.kind === 'ltom').map((event) => event.time)
  // 북이 없는 곡이나 구간에서는 마디 첫 박에 숨을 쉰다.
  const bars = []
  for (let time = 0; time < end; time += beatMs * meter) bars.push(time)
  const quiet = bars.filter((time) => !kicks.some((kick) => Math.abs(kick - time) < beatMs * meter))
  return {
    beatMs,
    barMs: beatMs * meter,
    pulses: limitPulses([...kicks, ...quiet].sort((a, b) => a - b)),
    // 네 마디마다 무대가 새 장면으로 바뀐다.
    scenes: bars.filter((_, i) => i % 4 === 0),
    lanes: [0, 1, 2, 3, 4].map((lane) => limitPulses(notes.filter((note) => note.lane === lane).map((note) => note.time))),
    notes,
  }
}

/** 정렬된 시각들 중 time 이하인 마지막 자리. 없으면 -1. */
export function lastIndex(times, time) {
  let low = 0, high = times.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (times[middle] <= time) low = middle + 1
    else high = middle
  }
  return low - 1
}

const glow = (times, time, fall) => {
  const index = lastIndex(times, time)
  return index < 0 ? 0 : Math.exp(-(time - times[index]) / fall)
}

/** 지금 이 순간의 조명 상태. out을 다시 써서 매 프레임 객체를 만들지 않는다. */
export function readShow(show, time, out = { lanes: [0, 0, 0, 0, 0] }) {
  out.beat = time / show.beatMs
  out.pulse = glow(show.pulses, time, 260)
  out.scene = Math.max(0, lastIndex(show.scenes, time))
  for (let lane = 0; lane < 5; lane++) out.lanes[lane] = glow(show.lanes[lane], time, 420)
  return out
}

// 이 콤보에 닿을 때마다 관객석이 무대 앞줄부터 한 줄씩 켜진다.
export const ROW_COMBOS = [2, 4, 7, 10, 14, 18, 23, 28, 34, 40]
export const ROWS = ROW_COMBOS.length

export const litRows = (combo) => ROW_COMBOS.filter((need) => combo >= need).length

/** 공연장에 모인 관객 비율. 잘 칠수록 빈자리가 찬다. */
export const attendance = (hits, total) => (total > 0 ? Math.min(1, 0.55 + 0.6 * (hits / total)) : 0.55)

/**
 * 실제로 켜진 줄 수를 목표로 천천히 옮긴다. 켜질 때는 앞줄부터 차례로 번지고,
 * 콤보가 끊기면 뒷줄부터 1초쯤에 걸쳐 잠잠해진다.
 */
export function spreadRows(current, target, dt) {
  return current < target ? Math.min(target, current + dt * 5) : Math.max(target, current - dt * 9)
}

/** 뒷면까지 원근이 있는 런웨이의 치수. 판정선에서 배율이 1이라 건반과 줄이 맞는다. */
export function runway(visible, below, far = 0.4, tilt = 58) {
  const angle = tilt * Math.PI / 180
  const length = Math.max(1, visible) / (Math.cos(angle) * far)
  const perspective = length * Math.sin(angle) * far / (1 - far)
  const project = (distance) => {
    const scale = perspective / (perspective + distance * Math.sin(angle))
    return { scale, up: distance * Math.cos(angle) * scale }
  }
  return { length, perspective, tilt, below: below / Math.cos(angle), project }
}

/**
 * 공연장 배치. 화면 크기와 런웨이 위치에서 무대·LED 화면·관객석 자리를 정한다.
 * track이 없으면(곡 고르기, 결과) 런웨이 없이 관객석이 가득 찬다.
 */
export function placeVenue({ width, height, top = 0, floor, track = null }) {
  const cx = track ? track.left + track.width / 2 : width / 2, short = height < 460
  const wing = Math.min(width * 0.5, 640), deck = short ? 7 : 12, lip = short ? 5 : 9
  const truss = top + (short ? 6 : 12), ledTop = truss + (short ? 8 : 16)
  const ledHeight = Math.max(0, floor - deck - 4 - ledTop), ledWidth = Math.min(ledHeight * 2, wing * 1.24)
  const wide = !track || track.width < width * 0.8
  const lane = track && runway(track.hit - floor, 1), angle = lane ? lane.tilt * Math.PI / 180 : 0
  return {
    cx, floor, wing, deck, lip, truss, setTop: truss + 6,
    led: { x: cx - ledWidth / 2, y: ledTop, w: ledWidth, h: ledHeight },
    reach: Math.max(height * 0.8, 300),
    small: short ? 10 : 14, big: wide ? Math.min(74, height * 0.13) : 34,
    end: wide ? height : track.hit + 14,
    /** 화면 높이 y에서 런웨이 반폭. 관객은 이 바깥에 선다. */
    aisle(y) {
      if (!lane) return -1e6
      const up = track.hit - y
      if (up <= 0) return track.width / 2 + 4
      const distance = up * lane.perspective / Math.max(1, lane.perspective * Math.cos(angle) - up * Math.sin(angle))
      return track.width / 2 * lane.perspective / (lane.perspective + distance * Math.sin(angle)) + 4
    },
  }
}
