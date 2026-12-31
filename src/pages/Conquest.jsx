import { localize } from '../lib/locale.js'
import { memo, useEffect, useEffectEvent, useReducer, useRef, useState } from 'react'
import { CakeTitle, Commander, Feast, MotifIcon, TeamCake, TierCake } from '../components/ConquestArt'
import { SpeakerIcon } from '../components/SoundButton'
import { prefersCalm } from '../lib/arcadeStage'
import { createWorld, DIFFICULTIES, FACTIONS, getLevelConfig, MAX_LEVEL, marchingSoldiers, readProgress, recordWin, progressKey, sendTroops, tickWorld } from '../lib/conquest'
import { createAim, REACH } from '../lib/conquestAim'
import { GLAZES } from '../lib/dessertBake'
import { heroImages } from '../lib/dessertHeroes'
import { createDessertStage } from '../lib/dessertStage'
import { gameClock } from '../lib/gameClock'
import useConquestAudio from '../hooks/useConquestAudio'
import './Conquest.css'

function initialize() {
  let storage
  try { storage = window.localStorage } catch { /* Continue without saved records. */ }
  const records = { child: readProgress(storage), adult: readProgress(storage, 'adult') }
  return { mode: 'audience', difficulty: 'child', records, selected: records.child.selected, level: 1, result: null, round: 0 }
}

function reducer(state, action) {
  const progress = state.records[state.difficulty]
  if (action.type === 'audience') return { ...state, mode: 'audience', result: null }
  if (action.type === 'difficulty' && Object.hasOwn(DIFFICULTIES, action.difficulty)) {
    const profile = state.records[action.difficulty]
    return { ...state, difficulty: action.difficulty, mode: 'menu', selected: profile.selected, level: Math.min(MAX_LEVEL, profile.cleared[profile.selected] + 1), result: null }
  }
  if (action.type === 'select') return { ...state, selected: action.team, level: Math.min(MAX_LEVEL, progress.cleared[action.team] + 1), records: { ...state.records, [state.difficulty]: { ...progress, selected: action.team } } }
  if (action.type === 'level' && action.level <= progress.cleared[state.selected] + 1) return { ...state, level: action.level }
  if (action.type === 'start' && state.mode !== 'audience') return { ...state, mode: 'battle', result: null, round: state.round + 1 }
  if (action.type === 'menu') return { ...state, mode: 'menu', result: null, level: Math.min(MAX_LEVEL, progress.cleared[state.selected] + 1) }
  if (action.type === 'next' && state.result?.status === 'won' && state.level < MAX_LEVEL) return { ...state, level: state.level + 1, result: null, round: state.round + 1 }
  if (action.type === 'finish') return { ...state, result: action.world, records: action.world.status === 'won' ? { ...state.records, [state.difficulty]: recordWin(progress, action.world) } : state.records }
  return state
}

const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
const landLabel = (land, ours) => localize(`${land.id + 1}번 땅, ${ours ? '내 땅' : FACTIONS[land.owner]?.name || '빈 땅'}, 군사 ${Math.floor(land.troops)}명`, `Island ${land.id + 1}, ${ours ? 'Mine' : FACTIONS[land.owner]?.name || 'Neutral'}, ${Math.floor(land.troops)} troops`)
const summary = (world) => ({ counts: FACTIONS.map((_, index) => world.territories.filter((land) => land.owner === index).length), seconds: Math.floor(world.time), status: world.status })

// 다른 손가락이나 손바닥이 닿아 있으면 브라우저가 click을 만들지 않는다. 그래서 손을 뗄 때 바로 누른 것으로 본다.
const fingers = new Map()
let pressedAt = -Infinity
const justPressed = (event) => event.detail !== 0 && performance.now() - pressedAt < 700
const pressing = (onPress) => ({
  onPointerDown(event) { if (event.button === 0) fingers.set(event.pointerId, event.currentTarget) },
  onPointerCancel(event) { fingers.delete(event.pointerId) },
  onPointerUp(event) {
    const node = event.currentTarget, box = node.getBoundingClientRect(), started = fingers.get(event.pointerId) === node
    fingers.delete(event.pointerId)
    if (!started || node.disabled || event.clientX < box.left - 8 || event.clientX > box.right + 8 || event.clientY < box.top - 8 || event.clientY > box.bottom + 8) return
    pressedAt = performance.now(); onPress(event)
  },
})
/** 뒤따라오는 click은 새로 바뀐 화면의 단추를 누르지 않게 버리고, 키보드와 화면 낭독기의 click만 받는다. */
const Press = ({ onPress, ...rest }) => <button type="button" {...rest} {...pressing(onPress)} onClick={(event) => { if (!justPressed(event)) onPress(event) }} />
/** 접었다 펴는 제목. 키보드와 화면 낭독기는 브라우저가 원래 하던 대로 접고 편다. */
const Fold = ({ onPress, ...rest }) => <summary {...rest} {...pressing(onPress)} onClick={(event) => { if (justPressed(event)) event.preventDefault() }} />

const Icon = ({ children }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
const Stars = ({ count }) => <span className="ct-star-row" aria-hidden="true">{[1, 2, 3].map((n) => <svg key={n} viewBox="0 0 24 24" className={n <= count ? 'is-on' : ''}><path d="m12 2.500 2.900 6.200 6.700.9-4.900 4.700 1.200 6.700L12 17.700 6.100 21l1.200-6.700L2.400 9.600l6.700-.9z" /></svg>)}</span>

/** 캔버스 위에 겹쳐 둔 투명한 섬. 손가락, 키보드, 화면 낭독기가 모두 여기를 쓴다. 숫자는 전장이 직접 고친다. */
const Islands = memo(function Islands({ world }) {
  return world.territories.map((land) => (
    <g key={land.id} className="ct-land" data-land={land.id} role="button" aria-pressed="false" tabIndex={0}>
      <path className="ct-island" d={land.path} />
      <g transform={`translate(${land.x} ${land.y})`}><text y="27" textAnchor="middle" className="ct-troop-count" aria-hidden="true">{Math.floor(land.troops)}</text></g>
    </g>
  ))
}, () => true)

/** 규칙은 초당 30번, 그림은 화면 주사율로 돈다. React는 글자가 바뀔 때만 다시 그린다. */
function Battle({ level, player, difficulty, help, onHelp, audio, onFinish, onMenu, onRestart }) {
  const [first] = useState(() => createWorld(level, player, window.matchMedia('(max-aspect-ratio: 9/10)').matches, difficulty))
  const [view, setView] = useState(() => summary(first))
  const [notice, setNotice] = useState(localize('내 케이크에서 다른 케이크로 쭉 끌어 보세요!', 'Drag from your cake to another one!'))
  const [aim] = useState(createAim)
  const worldRef = useRef(first), stageRef = useRef(null), canvasRef = useRef(null), svgRef = useRef(null), fleetsRef = useRef(null), bubbleRef = useRef(null)
  const ui = useRef({ source: null, drag: null, refused: false, tick: 0, bubble: null })
  const playing = view.status === 'playing', config = first.config

  // 겹쳐 둔 섬 단추의 상태를 전장과 맞춘다. 바뀐 것만 고친다.
  const syncLands = () => {
    const world = worldRef.current, { source, drag } = ui.current, nodes = svgRef.current.querySelectorAll('.ct-land')
    for (const land of world.territories) {
      const node = nodes[land.id], troops = String(Math.floor(land.troops)), owner = String(land.owner), ours = land.owner === player
      const name = `ct-land${ours ? ' ct-land-ours' : ''}${source === land.id ? ' ct-land-selected' : ''}${drag?.target === land.id ? ' ct-land-target' : ''}`
      if (node.getAttribute('class') !== name) { node.setAttribute('class', name); node.setAttribute('aria-pressed', String(source === land.id)) }
      if (node.dataset.troops === troops && node.dataset.owner === owner) continue
      node.dataset.troops = troops; node.dataset.owner = owner; node.setAttribute('aria-label', landLabel(land, ours)); node.querySelector('text').textContent = troops
    }
  }
  const syncFleets = () => {
    const world = worldRef.current, host = fleetsRef.current, known = new Map([...host.children].map((node) => [Number(node.dataset.fleet), node]))
    for (const fleet of world.fleets) {
      let node = known.get(fleet.id)
      known.delete(fleet.id)
      if (!node) { node = document.createElementNS('http://www.w3.org/2000/svg', 'g'); node.setAttribute('class', 'ct-fleet'); Object.assign(node.dataset, { fleet: fleet.id, owner: fleet.owner, target: fleet.toId, dispatched: fleet.totalUnits }); host.append(node) }
      const marching = marchingSoldiers(fleet, world.territories[fleet.toId], world.time).map((one) => one.id).join(' ')
      if (node.dataset.marching !== marching) node.dataset.marching = marching
    }
    for (const node of known.values()) node.remove()
  }
  const setSource = (id) => { ui.current.source = id; syncLands() }
  const setDrag = (drag) => { ui.current.drag = drag; syncLands() }

  /** 손가락 바로 위에 이유를 띄운다. */
  const say = (text, point) => {
    const node = bubbleRef.current, matrix = svgRef.current.getScreenCTM(), host = canvasRef.current.getBoundingClientRect()
    const x = point.x * matrix.a + matrix.e - host.left, y = point.y * matrix.d + matrix.f - host.top
    node.textContent = text; node.style.left = `${Math.max(90, Math.min(host.width - 90, x))}px`; node.style.top = `${Math.max(48, y - 74)}px`; node.dataset.show = 'true'
    gameClock.clearTimeout(ui.current.bubble); ui.current.bubble = gameClock.setTimeout(() => { delete node.dataset.show }, 1100)
  }
  const refuse = (land, point) => {
    stageRef.current?.refuse(land.id); audio.play('refuse'); say(localize('군사가 모이는 중!', 'Gathering troops!'), point ?? { x: land.x, y: land.y - 30 })
    setNotice(localize('군사가 모일 때까지 조금만 기다려 주세요.', 'Wait for more troops.'))
  }
  const send = (from, to, point) => {
    const world = worldRef.current, origin = world.territories[from]
    if (from === to) return
    setSource(null)
    if (origin.owner !== player) return
    if (Math.floor(origin.troops) < 1) { refuse(origin, point); return }
    audio.unlock()
    advance(sendTroops(world, from, to))
    setNotice(localize(`군사 전원 출발! ${world.territories[to].owner === player ? '우리 케이크에 힘을 보태요.' : '우리 글레이즈로 덮으러 가요!'}`, `All troops away! ${world.territories[to].owner === player ? 'Reinforcements are coming.' : 'Cover it in our glaze!'}`))
  }
  /** 끌거나 골라 둔 출발 케이크를 빼앗겼다. 표시를 지우고 이유를 알린다. */
  const lose = (land, point) => {
    aim.clear(); ui.current.drag = null; setSource(null)
    say(localize('케이크를 빼앗겼어요!', 'They took this cake!'), point ?? { x: land.x, y: land.y - 30 })
    setNotice(localize('케이크를 빼앗겼어요. 다른 우리 케이크에서 끌어 보세요.', 'They took that cake. Drag from another one of yours.'))
  }
  const activate = (id) => {
    const land = worldRef.current.territories[id], { source } = ui.current
    if (worldRef.current.status !== 'playing') return
    if (source !== null && source !== id && worldRef.current.territories[source].owner === player) send(source, id)
    else if (land.owner === player) { setSource(id); setNotice(localize('좋아요! 이제 도착할 케이크를 선택하세요. 우리 케이크로 지원도 가능해요.', 'Now choose a target. You can reinforce your own cakes too.')) }
    else { setSource(null); setNotice(localize('먼저 우리 영웅이 서 있는 케이크를 골라 주세요.', 'Choose a cake with your hero on it first.')) }
  }

  /** 규칙이 한 걸음 나아간 뒤 소리, 그림, 화면 글자를 맞춘다. */
  const advance = (world) => {
    const before = worldRef.current
    if (world === before) return
    worldRef.current = world
    audio.observe(before, world)
    for (const land of world.territories) if (land.owner !== before.territories[land.id].owner) {
      const army = before.fleets.find((fleet) => fleet.toId === land.id && fleet.owner === land.owner)
      stageRef.current?.capture(land.id, land.owner, army ?? { x: land.x - 1, y: land.y })
      if (ui.current.source === land.id && land.owner !== player) lose(land, ui.current.drag)
    }
    syncLands(); syncFleets()
    setView((old) => { const next = summary(world); return next.seconds === old.seconds && next.status === old.status && next.counts.every((count, i) => count === old.counts[i]) ? old : next })
    if (world.status !== 'playing') { ui.current.source = null; ui.current.drag = null; aim.clear(); onFinish(world) }
  }
  const step = useEffectEvent((dt) => advance(tickWorld(worldRef.current, dt)))
  const sync = useEffectEvent(() => { syncLands(); syncFleets() })
  const drop = useEffectEvent(() => { aim.clear(); ui.current.drag = null; setSource(null) })

  useEffect(() => {
    if (!playing || help) return
    const live = ui.current
    let last = gameClock.now()
    live.tick = last
    const timer = gameClock.setInterval(() => { const now = gameClock.now(); live.tick = now; step((now - last) / 1000); last = now }, 1000 / 30)
    return () => { gameClock.clearInterval(timer); live.tick = 0 }
  }, [playing, help])

  useEffect(() => {
    const canvas = canvasRef.current, svg = svgRef.current, state = ui.current, images = heroImages(() => stage.dressHeroes()), stage = createDessertStage({ canvas, images, calm: prefersCalm() })
    let frame = null, last = null, size = '', timer = null
    const draw = (dt) => { const world = worldRef.current, ahead = state.tick ? Math.min(0.04, Math.max(0, (gameClock.now() - state.tick) / 1000)) : 0; stage.frame(dt, world, world.time + ahead, state) }
    const resize = () => {
      const host = canvas.getBoundingClientRect(), matrix = svg.getScreenCTM(), next = `${host.width} ${host.height} ${matrix?.a} ${matrix?.e - host.left} ${matrix?.f - host.top}`
      if (!host.width || !matrix?.a || next === size) return
      size = next
      stage.layout({ width: host.width, height: host.height, dpr: Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3.4e6 / (host.width * host.height))), k: matrix.a, x: matrix.e - host.left, y: matrix.f - host.top })
      draw(0)
    }
    const loop = (now) => { frame = gameClock.requestAnimationFrame(loop); draw(last === null ? 0 : Math.min(0.05, (now - last) / 1000)); last = now }
    stageRef.current = stage
    stage.setWorld(worldRef.current); sync(); resize()
    frame = gameClock.requestAnimationFrame(loop)
    const observer = new ResizeObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(resize, 120) })
    observer.observe(canvas); observer.observe(svg)
    const refont = () => { size = ''; resize() }
    document.fonts?.load('700 23px Sunflower', '0123456789').then((faces) => { if (faces.length && stageRef.current === stage) refont() }, () => {})
    // 아이폰이 손가락을 화면 스크롤이나 길게 누르기로 가져가지 못하게 한다.
    const hold = (event) => { if (event.cancelable) event.preventDefault() }, cancel = () => drop()
    window.addEventListener('blur', cancel)
    svg.addEventListener('touchstart', hold, { passive: false }); svg.addEventListener('touchmove', hold, { passive: false })
    return () => {
      gameClock.cancelAnimationFrame(frame); gameClock.clearTimeout(state.bubble); observer.disconnect(); window.clearTimeout(timer); stageRef.current = null
      window.removeEventListener('blur', cancel); svg.removeEventListener('touchstart', hold); svg.removeEventListener('touchmove', hold)
    }
  }, [])

  const pointAt = (event) => {
    const matrix = svgRef.current?.getScreenCTM()
    return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null
  }
  const reach = () => REACH / (svgRef.current?.getScreenCTM()?.a || 1)
  const landOf = (event) => { const node = event.target.closest?.('.ct-land'); return node ? Number(node.dataset.land) : null }
  const mine = view.counts[player]

  return <section className="ct-battle" aria-label={localize('전투', 'Battle')}>
    <canvas ref={canvasRef} className="ct-canvas" aria-hidden="true" />
    <div className="ct-map-stage" inert={!playing || help}>
      <svg ref={svgRef} className="ct-map ct-board" viewBox={`0 0 ${first.width} ${first.height}`} aria-label={localize(`${level}탄 전장, 땅 ${config.count}개`, `Stage ${level}, ${config.count} islands`)} role="group"
        onKeyDown={(event) => {
          const id = landOf(event)
          if (id !== null && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); event.stopPropagation(); activate(id) }
          if (event.key === 'Escape') setSource(null)
        }}
        onClick={(event) => { const id = landOf(event); if (event.detail === 0 && id !== null) activate(id) }}
        onPointerDown={(event) => {
          const world = worldRef.current
          if (world.status !== 'playing' || event.button !== 0 || !aim.down(event.pointerId, world, pointAt(event), reach())) return
          event.preventDefault()
          ui.current.refused = false
          svgRef.current.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const world = worldRef.current, point = pointAt(event), dragging = aim.move(event.pointerId, world, point, reach())
          if (!dragging) return
          const origin = world.territories[dragging.from]
          if (origin.owner !== player) { lose(origin, point); return }
          if (origin.troops < 1) { if (!ui.current.refused) { ui.current.refused = true; refuse(origin, point) } return }
          ui.current.source = dragging.from
          setDrag({ x: point.x, y: point.y, target: dragging.target })
        }}
        onPointerUp={(event) => {
          const point = pointAt(event), result = aim.up(event.pointerId, worldRef.current, point, reach()), dragged = ui.current.drag
          if (!result) return
          setDrag(null)
          if (result.send) send(...result.send, point)
          else if (result.tap !== undefined) activate(result.tap)
          else if (!aim.busy) { setSource(null); if (dragged) { setNotice(localize('바다에 놓아서 취소했어요. 케이크 위에서 손을 떼 보세요.', 'Cancelled at sea. Let go on a cake to send.')); say(localize('취소!', 'Cancelled'), point) } }
        }}
        onPointerCancel={(event) => { aim.drop(event.pointerId); ui.current.drag = null; setSource(null) }}
        onLostPointerCapture={(event) => { aim.drop(event.pointerId); if (!aim.busy) setDrag(null) }}>
        <rect width={first.width} height={first.height} fill="none" pointerEvents="all" />
        <Islands world={first} />
        <g ref={fleetsRef} aria-hidden="true" />
      </svg>
    </div>
    <p ref={bubbleRef} className="ct-bubble" aria-hidden="true" />

    <header className="ct-hud">
      <div className="ct-hud-side">
        <Press className="ct-square" onPress={onMenu} aria-label={localize('팀 · 모험 고르기', 'Teams & stages')}><Icon><path d="M15 5 8 12l7 7" /></Icon></Press>
        <Press className="ct-square" onPress={onRestart} disabled={!playing} aria-label={localize('이번 탄 다시 시작', 'Restart stage')}><Icon><path d="M19 12a7 7 0 1 1-2.300-5.200M19.500 3v4.500H15" /></Icon></Press>
      </div>
      <div className="ct-hud-title"><span className="ct-mode-badge">{DIFFICULTIES[difficulty].label} {localize('모드', 'mode')}</span><h1>{localize(`${level}탄`, `Stage ${level}`)} <span>{config.name}</span></h1></div>
      <div className="ct-hud-side"><Tools audio={audio} help={help} onHelp={onHelp} /></div>
    </header>
    <div className="ct-score">
      <p><span className="ct-battle-clock" aria-label={localize('진행 시간', 'Time')}>{formatTime(view.seconds)}</span><span>{localize('우리 케이크', 'Our cakes')} <strong data-testid="ct-owned">{mine}</strong><span className="ct-of"> / {config.count}</span></span></p>
      <div className="ct-roll" role="img" aria-label={FACTIONS.map((team, index) => `${team.name} ${view.counts[index]}`).join(', ')}>
        {[player, ...FACTIONS.map((_, index) => index).filter((index) => index !== player)].map((index) => <span key={index} style={{ flexGrow: view.counts[index], '--glaze': GLAZES[index].css, '--glaze-dark': GLAZES[index].dark }} hidden={!view.counts[index]}><MotifIcon index={index} />{view.counts[index]}</span>)}
        <span className="ct-roll-rest" style={{ flexGrow: config.count - view.counts.reduce((sum, count) => sum + count, 0) }} />
      </div>
    </div>
    <p className="ct-map-notice" role="status">{notice}</p>
  </section>
}

function Tools({ audio, help, onHelp }) {
  return <>
    <Press className="ct-square" onPress={() => onHelp(!help)} aria-label={localize('놀이 방법', 'How to play')} aria-expanded={help} aria-controls="ct-guide"><Icon><path d="M8.500 9a3.500 3.500 0 1 1 5.300 3c-1.200.8-1.800 1.400-1.800 2.700M12 19h.01" /></Icon></Press>
    <Press className="ct-square ct-sound-button" onPress={audio.toggleSound} aria-label={audio.sound ? localize('소리 끄기', 'Mute') : localize('소리 켜기', 'Unmute')} aria-pressed={audio.sound}><span className="ct-sound-bars"><SpeakerIcon muted={!audio.sound} /></span></Press>
  </>
}

const RULES = [
  [localize('기다리기', 'Wait'), localize('내 케이크에서 군사가 조금씩 모여요. 케이크마다 최대 150명!', 'Each cake gathers up to 150 troops!')],
  [localize('끌어 보내기', 'Send'), localize('내 케이크를 누른 채 다른 케이크에 놓으면 군사 전원이 비스킷 배로 출발해요. 두 곳을 차례로 눌러도 돼요. 바다에 놓으면 취소돼요.', 'Drag from your cake to another, or tap both in order. Drop in the sea to cancel.')],
  [localize('차지하기', 'Capture'), localize('길에서 다른 팀을 만나면 한 명씩 함께 사라져요. 남은 군사로 상대 병력을 이기면 우리 글레이즈로 덮여요. 빈 케이크도 차지해야 해요!', 'Opposing troops cancel out one for one. Outnumber the defenders to pour your glaze. Capture plain cakes too!')],
  [localize('힘 합치기', 'Reinforce'), localize('우리 케이크에 보내면 지원군! 다섯 명씩 출발하고, 도착한 만큼 힘을 보태요.', 'Send troops to your own cakes in groups of five to reinforce them.')],
]
function Guide({ battle, onClose }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])
  return <div className="ct-veil"><section className="ct-guide ct-card" id="ct-guide" aria-label={localize('놀이 방법', 'How to play')} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
    <h2>{localize('손가락 하나로 모두 내 케이크!', 'Every cake with one finger!')}</h2>
    <ol>{RULES.map(([title, text]) => <li key={title}><b>{title}</b>{text}</li>)}</ol>
    <small>{localize('키보드: Tab으로 고르고 Enter로 출발지와 도착지를 정해요. Esc는 취소.', 'Keyboard: Tab to move, Enter to pick a start and target, Esc to cancel.')}</small>
    {battle && <strong className="ct-guide-paused">{localize('설명을 읽는 동안 전투는 멈춰 있어요.', 'Battle pauses while you read.')}</strong>}
    <Press ref={ref} className="ct-primary" onPress={onClose}>{localize('알겠어요', 'Got it')}</Press>
  </section></div>
}

function Result({ world, level, team, index, difficulty, stars, audio, onPrimary, onMenu }) {
  const box = useRef(null), ref = useRef(null), won = world.status === 'won', last = level === MAX_LEVEL
  const [ready, setReady] = useState(false)
  // 끌던 손가락이 갑자기 뜬 단추를 누르지 않게, 창이 다 올라온 뒤에 단추를 연다.
  useEffect(() => { box.current?.focus({ preventScroll: true }); const timer = gameClock.setTimeout(() => setReady(true), 950); return () => gameClock.clearTimeout(timer) }, [])
  useEffect(() => { if (ready) ref.current?.focus({ preventScroll: true }) }, [ready])
  const trap = (event) => {
    if (event.key !== 'Tab') return
    const buttons = event.currentTarget.querySelectorAll('button'), edge = event.shiftKey ? buttons[0] : buttons[buttons.length - 1]
    if (document.activeElement === edge) { event.preventDefault(); buttons[event.shiftKey ? buttons.length - 1 : 0].focus() }
  }
  return <div ref={box} tabIndex={-1} className="ct-veil ct-result-overlay" role="dialog" aria-modal="true" aria-labelledby="ct-result-title" onKeyDown={trap}><div className="ct-card ct-result">
    <Feast team={team} index={index} won={won} onBite={() => audio.play('bite')} />
    <div className="ct-result-copy">
      <span className="ct-result-kicker">{DIFFICULTIES[difficulty].label} {localize('모드 ·', 'mode ·')} {won ? localize(`${level}탄 정복 완료`, `Stage ${level} cleared`) : localize(`${level}탄`, `Stage ${level}`)}</span>
      <h2 id="ct-result-title">{won ? localize('내가 다 먹었다!', 'All mine!') : localize('한 번 더 해볼까?', 'One more try?')}</h2>
      {won ? <div role="img" aria-label={localize(`별 ${stars}개`, `${stars} stars`)}><Stars count={stars} /></div> : <p>{localize('작은 빈 케이크부터 차지해 군사를 모아 보세요.', 'Start with small plain cakes to gather troops faster.')}</p>}
      {won && last && <p>{localize('모든 케이크를 정복했어요! 다른 팀의 대장도 되어 볼까요?', 'You conquered every stage! Try another team?')}</p>}
      <p className="ct-result-stats"><span>{localize('걸린 시간', 'Time')} <b>{formatTime(world.time)}</b></span><span>{localize('차지한 횟수', 'Captures')} <b>{world.captures}</b></span></p>
      <div className="ct-result-actions" inert={!ready}><Press ref={ref} className="ct-primary" onPress={onPrimary}>{won ? last ? localize('다른 팀으로 모험하기', 'Change team') : localize(`${level + 1}탄으로 출발`, `On to stage ${level + 1}`) : localize('다시 출정하기', 'Retry')}</Press>
      <Press className="ct-plain" onPress={onMenu}>{localize('팀 · 모험 고르기', 'Teams & stages')}</Press></div>
    </div>
  </div></div>
}

function LevelPicker({ level, progress, selected, onPick }) {
  const ref = useRef(null), config = getLevelConfig(level), stars = progress.stars[`${selected}-${level}`] ?? 0
  useEffect(() => {
    const close = (event) => { if (event.type === 'keydown' ? event.key === 'Escape' : !ref.current?.contains(event.target)) ref.current.open = false }
    window.addEventListener('pointerdown', close); window.addEventListener('keydown', close)
    return () => { window.removeEventListener('pointerdown', close); window.removeEventListener('keydown', close) }
  }, [])
  return <details ref={ref} className="ct-level-picker">
    <Fold onPress={() => { ref.current.open = !ref.current.open }} aria-label={localize(`${level}탄 ${config.name}, 다른 탄 고르기`, `Stage ${level} ${config.name}, change stage`)}><b>{level}</b><span>{config.name}<small>{localize(`케이크 ${config.count}개`, `${config.count} cakes`)}</small></span>{stars > 0 && <Stars count={stars} />}<Icon><path d="m6 15 6-6 6 6" /></Icon></Fold>
    <div className="ct-level-popover ct-card">
      <p>{localize('앞 탄을 정복하면 다음 탄이 열려요.', 'Win to unlock the next stage.')}</p>
      <div className="ct-level-grid">{Array.from({ length: MAX_LEVEL }, (_, index) => {
        const number = index + 1, locked = number > progress.cleared[selected] + 1
        return <Press key={number} disabled={locked} aria-label={localize(`${number}탄${locked ? ', 잠김' : ''}`, `Stage ${number}${locked ? ', Locked' : ''}`)} aria-pressed={level === number} onPress={() => { onPick(number); ref.current.open = false }}><span>{number}</span>{locked ? <Icon><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Icon> : <Stars count={progress.stars[`${selected}-${number}`] ?? 0} />}</Press>
      })}</div>
    </div>
  </details>
}

export default function Conquest() {
  const [state, dispatch] = useReducer(reducer, undefined, initialize)
  const [help, setHelp] = useState(false)
  const { records, difficulty, selected, level, result, mode, round } = state
  const progress = records[difficulty], team = FACTIONS[selected], audience = DIFFICULTIES[difficulty]
  const audio = useConquestAudio(mode !== 'battle' ? 'menu' : result ? 'result' : 'battle', help)

  useEffect(() => {
    for (const [difficulty, progress] of Object.entries(records)) {
      try { localStorage.setItem(progressKey(difficulty), JSON.stringify(progress)) } catch { /* Storage is optional; the current session still progresses. */ }
    }
  }, [records])

  const start = (type = 'start') => { setHelp(false); audio.start(); dispatch({ type }) }
  const go = (action) => { setHelp(false); dispatch(action) }

  return <main className={`ct-container ct-is-${mode}`} style={{ '--glaze': GLAZES[selected].css, '--glaze-dark': GLAZES[selected].dark }}>
    {mode === 'battle' ? <>
      <Battle key={round} level={level} player={selected} difficulty={difficulty} help={help} onHelp={setHelp} audio={audio} onFinish={(world) => dispatch({ type: 'finish', world })} onMenu={() => go({ type: 'menu' })} onRestart={() => start()} />
      {result && <Result world={result} level={level} team={team} index={selected} difficulty={difficulty} stars={progress.stars[`${selected}-${level}`] ?? 1} audio={audio} onMenu={() => go({ type: 'menu' })} onPrimary={() => result.status !== 'won' ? start() : level < MAX_LEVEL ? start('next') : go({ type: 'menu' })} />}
    </> : <div className="ct-shop">
      <div className="ct-shop-tools"><Tools audio={audio} help={help} onHelp={setHelp} /></div>
      {mode === 'audience' ? <section className="ct-audience" aria-labelledby="ct-audience-title">
        <h1><span className="ct-sr">{localize('내가 다 먹었다!', 'Island Conquest!')}</span><CakeTitle lines={localize('내가|다 먹었다!', 'All|mine!').split('|')} /></h1>
        <h2 id="ct-audience-title">{localize('오늘은 누가 대장이 될까요?', 'Who is in command?')}</h2>
        <div className="ct-audience-grid">
          {Object.entries(DIFFICULTIES).map(([key, option]) => <Press key={key} className="ct-audience-card" aria-label={localize(`${option.label} 모드로 시작`, `${option.label} mode`)} onPress={() => { audio.play('select', key === 'child' ? 0 : 3); go({ type: 'difficulty', difficulty: key }) }}>
            <TierCake tiers={key === 'child' ? 1 : 3} /><span className="ct-tag"><strong>{option.label}</strong><span>{option.subtitle}</span></span>
          </Press>)}
        </div>
        <p className="ct-audience-note">{localize('아이와 어른의 기록은 따로 보관돼요.', 'Kids and adults have separate saves.')}</p>
      </section> : <>
        <div className="ct-shop-head"><Press className="ct-square" onPress={() => go({ type: 'audience' })} aria-label={localize('아이 · 어른 다시 선택', 'Choose kids or adults')}><Icon><path d="M15 5 8 12l7 7" /></Icon></Press><span className="ct-mode-badge">{audience.label} {localize('모드', 'mode')}</span></div>
        <section className="ct-team-section" aria-labelledby="ct-team-title">
          <h1 id="ct-team-title">{localize('누구와 함께 먹을까?', 'Choose your team')}</h1>
          <div className="ct-team-grid">{FACTIONS.map((faction, index) => <Press key={faction.id} className="ct-team-card" style={{ '--glaze': GLAZES[index].css, '--glaze-dark': GLAZES[index].dark }} onPress={() => { dispatch({ type: 'select', team: index }); audio.play('select', index) }} aria-pressed={selected === index} aria-label={`${faction.name}, ${faction.hero}`}>
            <TeamCake team={index} /><Commander team={faction} /><span className="ct-tag"><strong>{faction.hero}</strong>{progress.cleared[index] > 0 && <small>{progress.cleared[index]}{localize('탄', '')}</small>}</span>
          </Press>)}</div>
        </section>
        <div className="ct-counter">
          <p className="ct-team-line"><MotifIcon index={selected} /><strong>{team.trait}</strong><span>{team.tagline}</span></p>
          <LevelPicker level={level} progress={progress} selected={selected} onPick={(number) => dispatch({ type: 'level', level: number })} />
          <Press className="ct-primary ct-go" onPress={() => start()}>{localize(`${level}탄 출정하기`, `Play stage ${level}`)}</Press>
        </div>
      </>}
    </div>}
    {help && <Guide battle={mode === 'battle'} onClose={() => setHelp(false)} />}
  </main>
}
