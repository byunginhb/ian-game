export const MODES = { child: { label: '아이', time: 5000 }, adult: { label: '어른', time: 2000 } }

const cover = (art, label, clue, safe = false, effect = '') => ({ art, label, clue, safe, effect })

export const WORLDS = [
  {
    id: 'ice', icon: '❄', shortName: '얼음', name: '얼음 동굴', color: '#a5f6ff',
    tip: '유리처럼 투명한 얼음은 몸이 비쳐요. 반짝이는 길은 미끄러워요.',
    boards: [
      { weather: '서리가 내렸어요', covers: [
        cover('snow-rock', '눈 덮인 바위', '두꺼운 눈이 가려 줘요.', true),
        cover('glass-ice', '투명 얼음', '얼음 너머로 모습이 보여요!'),
        cover('igloo', '얼음집', '입구가 얼어서 미끄러워요!', false, 'slip'),
      ] },
      { weather: '얼음집 앞에 눈이 쌓였어요', covers: [
        cover('snow-pile', '작은 눈더미', '너무 낮아서 머리가 보여요.'),
        cover('glass-ice', '투명 얼음', '얼음 너머로 모습이 보여요!'),
        cover('igloo', '얼음집', '눈길을 밟고 안으로 쏙!', true),
      ] },
    ],
  },
  {
    id: 'fire', icon: '♨', shortName: '불', name: '불꽃 계곡', color: '#ffd28e',
    tip: '붉게 달아오른 곳과 불똥이 튀는 길을 피하세요.',
    boards: [
      { weather: '땅이 뜨끈뜨끈해요', covers: [
        cover('basalt', '검은 큰 바위', '식은 바위 뒤에 숨었어요.', true),
        cover('lava-rock', '빨간 용암 바위', '붉은 틈이 뜨거워 가까이 못 가요!', false, 'heat'),
        cover('stump', '낮은 그루터기', '너무 낮아서 머리가 보여요.'),
      ] },
      { weather: '불똥이 날아와요', covers: [
        cover('basalt', '불똥 옆 바위', '바위 앞에 뜨거운 불똥이 튀어요!', false, 'heat'),
        cover('lava-rock', '식은 용암 바위', '붉은 틈이 식어서 뒤에 숨었어요.', true, 'cooled'),
        cover('stump', '낮은 그루터기', '너무 낮아서 머리가 보여요.'),
      ] },
    ],
  },
  {
    id: 'wood', icon: '✿', shortName: '나무', name: '나무 숲', color: '#c6f2a1',
    tip: '바람이 잎을 날리면 속이 빈 통나무에 들어갈 수 있어요.',
    boards: [
      { weather: '바람이 잠잠해요', covers: [
        cover('bush', '잎이 무성한 덤불', '빽빽한 잎이 몸을 가려 줘요.', true),
        cover('log', '막힌 통나무', '낙엽이 입구를 막고 있어요.', false, 'blocked'),
        cover('stump', '낮은 그루터기', '너무 낮아서 머리가 보여요.'),
      ] },
      { weather: '돌풍이 불어요', covers: [
        cover('bush', '흔들리는 덤불', '바람에 잎이 날려 모습이 보여요!', false, 'wind'),
        cover('log', '빈 통나무', '바람이 낙엽을 치워 줬어요.', true),
        cover('stump', '낮은 그루터기', '너무 낮아서 머리가 보여요.'),
      ] },
    ],
  },
  {
    id: 'earth', icon: '◆', shortName: '땅', name: '흙바위 협곡', color: '#ffd6a5',
    tip: '땅이 흔들리면 흙굴 입구에 돌이 굴러올 수 있어요.',
    boards: [
      { weather: '발밑이 고요해요', covers: [
        cover('burrow', '열린 흙굴', '입구가 열려 있어 둘 다 쏙 숨었어요.', true),
        cover('sandstone', '단단한 바위', '큼직하고 단단해서 몸을 가려 줘요.', true),
        cover('pebbles', '느슨한 자갈 더미', '자갈이 와르르 무너져요!', false, 'crumble'),
      ] },
      { weather: '땅이 우르릉 울려요', covers: [
        cover('burrow', '막힌 흙굴', '구른 돌이 입구를 막았어요!', false, 'blocked'),
        cover('sandstone', '단단한 바위', '큼직하고 단단해서 몸을 가려 줘요.', true),
        cover('pebbles', '떨리는 자갈 더미', '자갈이 와르르 무너져요!', false, 'crumble'),
      ] },
    ],
  },
]

export const CAST = {
  moongchi: { label: '뭉치' },
  bori: { label: '보리' },
  villain: { label: '뿔투성이' },
}

function shuffle(values, random) {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const current = result[index]
    result[index] = result[other]
    result[other] = current
  }
  return result
}

export function makeRounds(worldId, random = Math.random) {
  const worlds = worldId === 'all' ? WORLDS : WORLDS.filter((world) => world.id === worldId)
  return worlds.flatMap((world) => world.boards.map((board, variant) => {
    const count = Math.floor(random() * 3)
    const friends = shuffle(['moongchi', 'bori'], random)
    return {
      world,
      weather: board.weather,
      variant,
      covers: shuffle(board.covers, random),
      visitors: [...friends.slice(0, variant === 0 ? Math.max(1, count) : count), 'villain'],
      wait: 650 + Math.floor(random() * 650),
    }
  }))
}

export function startRound() {
  return { phase: 'inspect', visitorIndex: -1, deadline: null, result: null }
}

function finish(round, kind, slot = null, elapsed = null) {
  return { ...round, phase: 'result', result: { kind, slot, elapsed } }
}

export function roundReducer(round, event) {
  switch (event.type) {
    case 'reset':
      return startRound()
    case 'ready':
      return round.phase === 'inspect' ? { ...round, phase: 'listen' } : round
    case 'visitor': {
      if (round.phase !== 'listen') return round
      const visitorIndex = round.visitorIndex + 1
      return event.visitors[visitorIndex] === 'villain'
        ? { ...round, phase: 'hide', visitorIndex, deadline: event.now + event.limit }
        : { ...round, phase: 'friend', visitorIndex }
    }
    case 'leave':
      return round.phase === 'friend' ? { ...round, phase: 'listen' } : round
    case 'timeout':
      return round.phase === 'hide' && event.now >= round.deadline ? finish(round, 'timeout') : round
    case 'choose':
      if (round.phase === 'friend') return finish(round, 'early', event.slot)
      if (round.phase !== 'hide') return round
      if (event.now >= round.deadline) return finish(round, 'timeout')
      return finish(round, event.cover.safe ? 'success' : 'miss', event.slot, event.now - (round.deadline - event.limit))
    default:
      return round
  }
}

export function summarize(results) {
  let stars = 0
  let combo = 0
  let longest = 0
  let fastest = null
  for (const result of results) {
    if (result.kind === 'success') {
      stars++
      combo++
      longest = Math.max(longest, combo)
      fastest = fastest === null ? result.elapsed : Math.min(fastest, result.elapsed)
    } else {
      combo = 0
    }
  }
  return { stars, longest, fastest }
}
