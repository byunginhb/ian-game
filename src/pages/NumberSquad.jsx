import { localize } from '../lib/locale.js'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { SKINS, STAGE_COUNT, TRACK_HALF, WORLDS, buySkin, courseName, createRun, createStage, readProgress, recordResult, saveProgress, stepRun, unlockedStage } from '../lib/numberSquad'
import { noteFor } from '../lib/factoryNotes'
import { createSquadScene } from '../lib/numberSquadScene'
import { createSquadAudio } from '../lib/numberSquadAudio'
import { SpeakerIcon } from '../components/SoundButton'
import './NumberSquad.css'

const freshInput = () => ({ target: 0, left: false, right: false, brake: false, drag: null, fingers: new Map() })
const START_HUD = { count: 1, coins: 0, combo: 0, fever: false }
const FONTS = ['800 100px "Big Shoulders Display"', '700 60px "IBM Plex Sans KR"']

const Star = ({ on }) => <svg className={`ns-star${on ? ' is-on' : ''}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z" /></svg>
const Nut = () => <svg className="ns-nut" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M7 3h10l5 9-5 9H7l-5-9zm5 5a4 4 0 100 8 4 4 0 000-8z" /></svg>
const Lock = () => <svg className="ns-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.5a5 5 0 0110 0V10h1.5v11h-13V10zm2.2 0h5.6V7.5a2.8 2.8 0 00-5.6 0z" /></svg>
const FACTORY_ICONS = {
  foundry: 'M4 5h16l-2 11a3 3 0 01-3 3H9a3 3 0 01-3-3zM2 5h20M9 9c1 2-1 3 0 5m4-5c1 2-1 3 0 5',
  paint: 'M5 4h12v5H5zM17 6h3v5h-9v3m-1.5 0h3v7h-3z',
  depot: 'M3 21V9l9-6 9 6v12M7 21v-8h10v8M7 17h10M12 13v8',
  launch: 'M12 2c4 4 4 9 3 14H9C8 11 8 6 12 2zM9 12l-4 4v3l4-2m6-5l4 4v3l-4-2m-3 1v5M12 8v2',
}
const Icon = ({ path }) => <svg className="ns-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>

/** 역 시간표처럼 한 장씩 넘어가는 숫자판 */
function Flip({ value, digits = 1 }) {
  const text = String(value).padStart(digits, ' ')
  return <span className="ns-flip" aria-hidden="true">{[...text].map((char, i) => <i key={`${text.length - i}:${char}`}>{char}</i>)}</span>
}

function supportsWebGL() {
  try {
    const probe = document.createElement('canvas'), gl = probe.getContext('webgl2') || probe.getContext('webgl')
    gl?.getExtension('WEBGL_lose_context')?.loseContext() // 확인용 컨텍스트는 바로 돌려준다.
    return Boolean(gl)
  } catch { return false }
}
const storage = () => { try { return window.localStorage } catch { return { getItem: () => null, setItem() {} } } }

/** 뗄 때 바로 눌리는 단추. 다른 손가락이 화면에 닿아 있으면 click이 오지 않는 기기가 있어 pointerup을 쓴다. */
function Press({ onPress, ...rest }) {
  const down = useRef(null)
  return (
    <button {...rest}
      onPointerDown={(event) => { if (event.button === 0) down.current = event.pointerId }}
      onPointerCancel={(event) => { if (down.current === event.pointerId) down.current = null }}
      onPointerUp={(event) => {
        if (down.current !== event.pointerId) return
        down.current = null
        const box = event.currentTarget.getBoundingClientRect()
        if (event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) onPress()
      }}
      onClick={(event) => { if (event.detail === 0) onPress() }} />
  )
}

/** 다음 기계 안내: 검사 문제나, 문 뒤에 숨은 포장기를 미리 알려 준다. */
function noticeFor(rows, index) {
  const row = rows[index], next = rows[index + 1]
  if (row?.type === 'quiz') return { key: `q${index}`, small: { math: localize('답이 적힌 검사대로!', 'Go to the answer!'), english: localize('이 영어 숫자는?', 'Which number is it?'), hanja: localize('이 한자 숫자는?', 'Which number is it?') }[row.quiz.kind], text: row.quiz.kind === 'math' ? `${row.quiz.prompt} = ?` : row.quiz.prompt }
  const pack = row?.type === 'pack' ? row : row?.type === 'gate' && next?.type === 'pack' ? next : null
  if (pack) return { key: `p${rows.indexOf(pack)}`, small: row === pack ? localize('이번 기계', 'This machine') : localize('이 문 다음 기계', 'After this gate'), text: localize(`${pack.size}대씩 포장`, `Packs of ${pack.size}`), note: localize(`딱 떨어지면 +${pack.size}, 남으면 내려요`, `Exact fit +${pack.size}, extras get off`) }
  return null
}

export default function NumberSquad() {
  const [progress, setProgress] = useState(() => readProgress(storage()))
  const [screen, setScreen] = useState('menu')
  const [panel, setPanel] = useState(null)
  const [stageNum, setStageNum] = useState(1)
  const [worldTab, setWorldTab] = useState(() => Math.floor((unlockedStage(progress) - 1) / 5))
  const [hud, setHud] = useState(START_HUD)
  const [track, setTrack] = useState({ index: 0, marks: [], notice: null })
  const [pop, setPop] = useState(null)
  const [boss, setBoss] = useState(null)
  const [result, setResult] = useState(null)
  const [webgl, setWebgl] = useState(supportsWebGL)
  const [epoch, setEpoch] = useState(0)
  const [braking, setBraking] = useState(false)
  const rootRef = useRef(null), hostRef = useRef(null), surfaceRef = useRef(null), cardRef = useRef(null), sceneRef = useRef(null), audioRef = useRef(null), runRef = useRef(null)
  const bossHpRef = useRef(null), bossBarRef = useRef(null), titleRef = useRef(null)
  const screenRef = useRef('menu'), progressRef = useRef(progress), skinRef = useRef(null)
  const inputRef = useRef(freshInput())
  const setBrake = (value) => { inputRef.current.brake = value; setBraking(value) }

  const skin = SKINS.find((item) => item.id === progress.skin) || SKINS[0]
  const unlocked = unlockedStage(progress), totalStars = progress.stars.reduce((sum, value) => sum + value, 0)

  const commit = (next) => { progressRef.current = next; setProgress(next); saveProgress(storage(), next) }
  const show = (next) => { screenRef.current = next; setScreen(next) }

  // 소리는 그래픽이 끊겨 무대를 다시 지어도 이어진다.
  useEffect(() => {
    const audio = createSquadAudio()
    audioRef.current = audio
    audio.setEnabled(progressRef.current.sound)
    const unsubscribe = gameClock.subscribe(() => {
      audio.setPaused(gameClock.isPaused())
      if (gameClock.isPaused()) { setBrake(false); Object.assign(inputRef.current, { left: false, right: false, drag: null, fingers: new Map() }) } // 쉬는 동안 뗀 손가락을 놓치지 않는다.
    })
    return () => { unsubscribe(); audio.dispose() }
  }, [])

  // 렌더러와 게임 루프는 화면이 살아 있는 동안 한 번만 만든다.
  useEffect(() => {
    if (!webgl) return undefined
    const host = hostRef.current, canvas = document.createElement('canvas')
    canvas.className = 'ns-canvas'
    host.appendChild(canvas)
    let scene, alive = true
    try { scene = createSquadScene(canvas) } catch { canvas.remove(); setWebgl(false); return undefined }
    sceneRef.current = scene
    const lost = (event) => event.preventDefault(), restored = () => setEpoch((n) => n + 1) // 그래픽이 끊겼다 돌아오면 무대를 새로 짓는다.
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', restored)
    const audio = audioRef.current
    const reload = () => { if (alive && runRef.current && skinRef.current) scene.load(runRef.current.stage, skinRef.current) }
    if (screenRef.current !== 'menu') reload()
    // 숫자판 글꼴이 늦게 오면 한 번 더 굽는다.
    const fonts = FONTS.filter((font) => !document.fonts?.check(font, '07대'))
    if (fonts.length) Promise.all(fonts.map((font) => document.fonts?.load(font, '0123456789+−×÷ 대씩포장'))).then((all) => { if (all.some((list) => list?.length)) reload() }).catch(() => {})
    // 크기 알림 안에서 바로 그리면 브라우저가 알림이 밀렸다고 경고한다. 다음 프레임에 맞춘다.
    const observer = new ResizeObserver(() => window.requestAnimationFrame(() => { if (alive) scene.resize() }))
    observer.observe(host)
    let popId = 0, lastShot = 0

    const onEvents = (run) => {
      const { rows } = run.stage
      let changed = false
      for (const event of run.events) {
        if (event.type === 'shot') {
          if (bossHpRef.current) bossHpRef.current.textContent = event.hpLeft
          if (bossBarRef.current) bossBarRef.current.style.transform = `scaleX(${event.fired / run.stage.bossHp})`
          if (run.time - lastShot > 0.09) { lastShot = run.time; audio.play('shot') }
          continue
        }
        changed = true
        if (event.type === 'coin') audio.play('coin', run.combo)
        else if (event.type === 'boss') { commit(recordResult(progressRef.current, run.stage.cfg.stage, event.outcome)); setBoss({ hp: event.hp }); setTrack((old) => ({ ...old, notice: null })); setBrake(false); setPop(null); audio.play('boss') } else if (event.type === 'end') {
          audio.music(-1); audio.play(event.win ? 'win' : 'lose')
          // 기록은 보스 앞에 선 순간 이미 저장했다. 기계가 살아나는 장면을 먼저 보여 준 뒤 결과를 올린다.
          gameClock.setTimeout(() => { if (runRef.current === run) { setResult(event); show('result') } }, event.win ? 2600 : 1500)
        } else {
          const message = noteFor(event, rows[event.row], rows[event.row + 1])
          if (message) setPop({ ...message, id: ++popId })
          const lamp = event.type === 'gate' || event.type === 'quiz' ? (event.good ? 'good' : 'bad') : event.type === 'pack' ? (event.perfect ? 'good' : 'plain') : event.type === 'hazard' ? (event.hit ? 'bad' : 'good') : 'plain'
          setTrack((old) => ({ index: event.row + 1, marks: [...old.marks.slice(0, event.row), lamp], notice: noticeFor(rows, event.row + 1) }))
          if (event.type === 'hazard') { if (event.hit) audio.play('hit') } else if (event.type === 'enemy') audio.play('hit')
          else if (event.type === 'pack') audio.play(event.perfect ? 'perfect' : 'pack')
          else audio.play(event.good ? 'good' : 'bad', run.combo)
          if (event.after > event.before) audio.play('build', event.after - event.before)
        }
      }
      if (changed) setHud({ count: Math.max(run.count - run.fired, 0), coins: run.coins, combo: run.combo, fever: run.fever })
    }

    let last = gameClock.now(), frame = 0
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), run = runRef.current, input = inputRef.current
      last = now
      if (run) {
        if (screenRef.current === 'menu') run.time += dt // 시작 화면: 진행 없이 조립 장면만
        else {
          input.target = Math.max(-TRACK_HALF, Math.min(TRACK_HALF, input.target + (Number(input.right) - Number(input.left)) * 14 * dt))
          stepRun(run, dt, input.target, input.brake)
          if (run.events.length) onEvents(run)
        }
        scene.update(run, dt, screenRef.current === 'menu' ? 'menu' : 'play')
        run.events.length = 0
      }
      frame = gameClock.requestAnimationFrame(tick)
    }
    frame = gameClock.requestAnimationFrame(tick)

    const onKey = (event) => {
      const down = event.type === 'keydown', key = keyOf(event), control = event.target.closest?.('button, a, input, select')
      if (key === 'ArrowLeft' || key === 'a') inputRef.current.left = down
      else if (key === 'ArrowRight' || key === 'd') inputRef.current.right = down
      else if (key === ' ' || key === 'ArrowDown' || key === 's') { if (screenRef.current === 'play' && !event.repeat) setBrake(down) } else return
      // 단추 위의 스페이스와 멈춘 동안의 키는 단추 몫으로 남겨 둔다.
      if (screenRef.current === 'play' && !gameClock.isPaused() && (!control || control.matches('[data-game-hold-action]'))) event.preventDefault()
    }
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey)
    return () => {
      alive = false
      gameClock.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey)
      canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored)
      observer.disconnect(); scene.dispose(); canvas.remove()
      sceneRef.current = null
    }
  }, [webgl, epoch])

  // 시작 화면 뒤에는 고른 공장에서 로봇이 조립되고 있다.
  useEffect(() => {
    skinRef.current = skin
    if (screen !== 'menu' || !sceneRef.current) return
    const stage = createStage(worldTab * 5 + 1, { easy: true, seed: 1 })
    runRef.current = createRun(stage)
    sceneRef.current.load(stage, skin)
  }, [screen, worldTab, skin, epoch])

  // 조작판이나 결과판이 가리지 않는 자리에 로봇이 오게 한다.
  useLayoutEffect(() => {
    const card = cardRef.current, root = rootRef.current
    if (screen === 'play' || !card || !root) { sceneRef.current?.setInset(null); return undefined }
    const fit = () => {
      if (!card.isConnected) return
      // 미끄러져 들어오는 동안에도 다 들어온 자리를 잰다.
      const top = titleRef.current?.offsetHeight ?? 0, { clientWidth: w, clientHeight: h } = root
      sceneRef.current?.setInset(card.offsetWidth > w * 0.7 ? { left: 0, right: 0, top, bottom: h - card.offsetTop } : { left: 0, right: w - card.offsetLeft, top, bottom: 0 })
    }
    const observer = new ResizeObserver(() => window.requestAnimationFrame(fit))
    observer.observe(card); observer.observe(root); fit()
    return () => observer.disconnect()
  }, [screen, epoch, webgl])

  // 아이폰이 끌기를 화면 스크롤로 가져가지 않게 한다.
  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return undefined
    const hold = (event) => { if (event.cancelable) event.preventDefault() }
    surface.addEventListener('touchstart', hold, { passive: false }); surface.addEventListener('touchmove', hold, { passive: false })
    return () => { surface.removeEventListener('touchstart', hold); surface.removeEventListener('touchmove', hold) }
  }, [screen])

  useEffect(() => { if (screen === 'result') cardRef.current?.focus() }, [screen])

  const startStage = (number) => {
    const audio = audioRef.current
    audio?.unlock(); audio?.play('tap')
    const stage = createStage(number, { easy: progress.easy, seed: 1 + Math.floor(Math.random() * 999983) })
    runRef.current = createRun(stage)
    inputRef.current = freshInput()
    setBraking(false)
    sceneRef.current?.load(stage, skin)
    audio?.music(stage.cfg.world)
    setStageNum(number); setWorldTab(stage.cfg.world); setHud(START_HUD); setTrack({ index: 0, marks: [], rows: stage.rows.length, notice: noticeFor(stage.rows, 0) }); setBoss(null); setResult(null); setPop(null); setPanel(null)
    show('play')
  }
  const toMenu = () => { audioRef.current?.music(-1); show('menu') }

  // 손가락마다 자리를 기억해, 조종하던 엄지를 떼면 남은 손가락이 그대로 이어받는다.
  const grab = (id, x) => { inputRef.current.drag = { id, x, start: inputRef.current.target } }
  const onPointerDown = (event) => {
    audioRef.current?.unlock()
    const input = inputRef.current
    input.fingers.set(event.pointerId, event.clientX)
    if (!input.drag) grab(event.pointerId, event.clientX)
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 이미 뗀 손가락 */ }
  }
  const onPointerMove = (event) => {
    const input = inputRef.current, w = event.currentTarget.clientWidth || 1
    if (event.pointerType !== 'mouse' || event.buttons) { input.fingers.set(event.pointerId, event.clientX); if (!input.drag) grab(event.pointerId, event.clientX) }
    if (input.drag?.id === event.pointerId) input.target = input.drag.start + ((event.clientX - input.drag.x) / Math.min(w, 620)) * 13
    else if (event.pointerType === 'mouse' && !input.drag) input.target = ((event.clientX - event.currentTarget.getBoundingClientRect().left) / w - 0.5) * Math.min(13, (w / event.currentTarget.clientHeight) * 9)
    input.target = Math.max(-TRACK_HALF, Math.min(TRACK_HALF, input.target))
  }
  const onPointerUp = (event) => {
    const input = inputRef.current
    input.fingers.delete(event.pointerId)
    if (input.drag?.id !== event.pointerId) return
    input.drag = null
    const rest = [...input.fingers].at(-1)
    if (rest) grab(...rest)
  }

  const world = WORLDS[Math.floor((stageNum - 1) / 5)], shownWorld = WORLDS[worldTab]
  const rowsTotal = track.rows ?? runRef.current?.stage.rows.length ?? 0

  return (
    <div ref={rootRef} className={`ns-container is-${screen}`}>
      <div ref={hostRef} className="ns-stage-host" />
      {!webgl && <p className="ns-unsupported" role="alert">{localize('이 기기에서는 3D 화면을 켤 수 없어요. 다른 브라우저에서 다시 열어 주세요.', '3D is unavailable on this device. Try another browser.')}</p>}

      {screen === 'menu' && webgl && (
        <>
          <header ref={titleRef} className="ns-title"><h1>{localize('숫자 특공대', 'Number Squad')}</h1><p>{localize('밤새 돌아가는 로봇 공장', 'The all-night robot factory')}</p></header>
          <section ref={cardRef} className="ns-desk" aria-label={localize('조작판', 'Control desk')}>
            <div className="ns-gauges">
              <span aria-label={localize(`너트 ${progress.coins}개`, `${progress.coins} nuts`)}><Nut /><Flip value={progress.coins} digits={3} /></span>
              <span aria-label={localize(`별 ${totalStars}개`, `${totalStars} stars`)}><Star on /><Flip value={totalStars} digits={2} /></span>
            </div>
            <div className="ns-tabs" role="group" aria-label={localize('공장 고르기', 'Choose a factory')}>
              {WORLDS.map((item, w) => <Press key={item.id} aria-pressed={w === worldTab} onPress={() => { audioRef.current?.unlock(); audioRef.current?.play('tap'); setWorldTab(w) }}><Icon path={FACTORY_ICONS[item.id]} /><span>{item.name}</span></Press>)}
            </div>
            <p className="ns-order-line"><b>{courseName(Math.min(Math.max(unlocked, worldTab * 5 + 1), worldTab * 5 + 5))}</b><span>{localize('고장 난 기계', 'Broken machine')}: {shownWorld.boss}</span></p>
            <div className="ns-stages" role="group" aria-label={localize('스테이지 선택', 'Choose a stage')}>
              {[1, 2, 3, 4, 5].map((n) => {
                const number = worldTab * 5 + n, locked = number > unlocked, stars = progress.stars[number - 1]
                return (
                  <Press key={number} className={`ns-stage${number === unlocked && !stars ? ' is-next' : ''}${stars ? ' is-done' : ''}`} disabled={locked} aria-label={locked ? localize(`${number}탄 잠김`, `Stage ${number} locked`) : localize(`${number}탄 출동`, `Start stage ${number}`)} title={courseName(number)} onPress={() => startStage(number)}>
                    <strong>{number}</strong>
                    {locked ? <Lock /> : <span className="ns-stage-stars">{[1, 2, 3].map((i) => <Star key={i} on={stars >= i} />)}</span>}
                  </Press>
                )
              })}
            </div>
            <div className="ns-switches">
              <div className="ns-toggle" role="group" aria-label={localize('난이도', 'Difficulty')}>
                <Press aria-pressed={progress.easy} onPress={() => commit({ ...progress, easy: true })}>{localize('쉬움', 'Easy')}</Press>
                <Press aria-pressed={!progress.easy} onPress={() => commit({ ...progress, easy: false })}>{localize('도전', 'Hard')}</Press>
              </div>
              <Press className="ns-key" onPress={() => setPanel('paint')}><span className="ns-swatch" style={{ '--a': skin.paint, '--b': skin.trim }} />{localize('도장실', 'Paint')}</Press>
              <Press className="ns-key" onPress={() => setPanel('help')}>{localize('놀이 방법', 'How to')}</Press>
              <Press className="ns-key ns-key-icon" aria-label={localize('소리', 'Sound')} aria-pressed={progress.sound} onPress={() => { audioRef.current?.setEnabled(!progress.sound); commit({ ...progress, sound: !progress.sound }) }}><SpeakerIcon muted={!progress.sound} /></Press>
            </div>
          </section>
          {panel && <Panel kind={panel} progress={progress} onClose={() => setPanel(null)} onPick={(item) => { audioRef.current?.unlock(); audioRef.current?.play(progress.skins.includes(item.id) ? 'tap' : 'buy'); commit(buySkin(progress, item.id)) }} />}
        </>
      )}

      {screen !== 'menu' && (
        <div className="ns-play">
          <div ref={surfaceRef} className="ns-surface" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
          <div className="ns-hud" hidden={screen === 'result'}>
            <div className="ns-panel">
              <span className="ns-count" aria-label={localize(`로봇 ${hud.count}대`, `${hud.count} robots`)}><small>{localize('로봇', 'Robots')}</small><Flip value={hud.count} digits={3} /></span>
              <span className="ns-line">
                <small>{stageNum}{localize('탄', '')} {courseName(stageNum)}</small>
                <span className="ns-lamps" aria-hidden="true">{Array.from({ length: rowsTotal }, (_, i) => <i key={i} className={`${track.marks[i] ? `is-${track.marks[i]}` : ''}${i === track.index && !boss ? ' is-now' : ''}`} />)}</span>
              </span>
              <span className="ns-count ns-count-nut" aria-label={localize(`너트 ${hud.coins}개`, `${hud.coins} nuts`)}><small><Nut />{hud.fever ? '×2' : ''}</small><Flip value={hud.coins} digits={2} /></span>
            </div>
            {boss && (
              <div className="ns-boss" role="status">
                <span>{world.boss} · {localize('고장', 'faults')}</span><b ref={bossHpRef}>{boss.hp}</b>
                <span className="ns-boss-bar"><i ref={bossBarRef} /></span>
              </div>
            )}
            {track.notice && !boss && <div key={track.notice.key} className="ns-notice" role="status"><small>{track.notice.small}</small><strong>{track.notice.text}</strong>{track.notice.note && <small>{track.notice.note}</small>}</div>}
            {stageNum === 1 && track.index === 0 && screen === 'play' && !boss && <p className="ns-tip">{localize('좌우로 끌어서 로봇이 더 많아지는 기계로 들어가요', 'Drag sideways into the machine that makes more robots')}</p>}
            {pop && screen === 'play' && <div key={pop.id} className={`ns-pop is-${pop.tone}`}>{pop.text}</div>}
            {hud.fever && !boss && <p className="ns-fever">{localize('가동률 최고! 너트 두 배', 'Full power! Double nuts')}</p>}
          </div>
          {screen === 'play' && !boss && (
            <button className={`ns-brake${braking ? ' is-on' : ''}`} data-game-hold-action aria-label={localize('브레이크: 누르고 있으면 천천히 달려요', 'Hold Brake to slow down')} aria-pressed={braking}
              onPointerDown={(event) => { audioRef.current?.unlock(); try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 이미 뗀 손가락 */ } setBrake(true) }}
              onPointerUp={() => setBrake(false)} onPointerCancel={() => setBrake(false)} onLostPointerCapture={() => setBrake(false)}
              onKeyDown={(event) => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) setBrake(true) }}
              onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') setBrake(false) }}
              onContextMenu={(event) => event.preventDefault()}>
              <span>{localize('브레이크', 'Brake')}</span>
            </button>
          )}
          {screen === 'play' && <Press className="ns-exit" onPress={toMenu}>{localize('탄 고르기', 'Stages')}</Press>}
        </div>
      )}

      {screen === 'result' && result && (
        <div ref={cardRef} tabIndex={-1} className={`ns-result${result.win ? ' is-win' : ''}`} role="dialog" aria-labelledby="ns-result-title">
          <h2 id="ns-result-title">{result.win ? localize(`${world.boss}, 다시 움직여요!`, `${world.boss} works again!`) : localize(`고장 ${result.bossHp - result.count}곳이 남았어요`, `${result.bossHp - result.count} faults left`)}</h2>
          <div className="ns-result-stars" aria-label={localize(`별 ${result.stars}개`, `${result.stars} stars`)}>{[1, 2, 3].map((i) => <Star key={i} on={result.stars >= i} />)}</div>
          <dl>
            <div><dt>{localize('내 로봇', 'Robots')}</dt><dd><Flip value={result.count} digits={2} /></dd></div>
            <div><dt>{localize('최고 가능', 'Best')}</dt><dd><Flip value={result.best} digits={2} /></dd></div>
            <div><dt>{localize('좋은 선택', 'Good picks')}</dt><dd>{result.goodPicks}/{result.picks}</dd></div>
            <div><dt>{localize('너트', 'Nuts')}</dt><dd><Nut />+{result.coins}</dd></div>
          </dl>
          <div className="ns-result-actions">
            {result.win && stageNum < STAGE_COUNT && <Press className="ns-go" onPress={() => startStage(stageNum + 1)}>{localize('다음 탄', 'Next stage')}</Press>}
            <Press className={result.win && stageNum < STAGE_COUNT ? 'ns-key' : 'ns-go'} onPress={() => startStage(stageNum)}>{localize('다시 도전', 'Try again')}</Press>
            <Press className="ns-key" onPress={toMenu}>{localize('탄 고르기', 'Stages')}</Press>
          </div>
        </div>
      )}
    </div>
  )
}

function Panel({ kind, progress, onClose, onPick }) {
  const closeRef = useRef(null)
  const close = useEffectEvent(onClose)
  useEffect(() => {
    closeRef.current?.focus()
    // 도장을 고르면 초점이 사라지는 브라우저가 있어 창 전체에서 Esc를 듣는다.
    const onKey = (event) => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const title = kind === 'paint' ? localize('도장실', 'Paint shop') : localize('놀이 방법', 'How to play')
  return (
    <div className="ns-cover" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="ns-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2>{kind === 'paint' && <span className="ns-wallet"><Nut /> {progress.coins}</span>}<Press ref={closeRef} className="ns-key ns-key-icon" aria-label={localize('닫기', 'Close')} onPress={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></Press></header>
        {kind === 'paint' ? (
          <div className="ns-paints">
            {SKINS.map((item) => {
              const owned = progress.skins.includes(item.id), active = progress.skin === item.id
              return (
                <Press key={item.id} aria-pressed={active} disabled={!owned && progress.coins < item.cost} style={{ '--a': item.paint, '--b': item.trim }} onPress={() => onPick(item)}>
                  <span className="ns-can" aria-hidden="true" />
                  <strong>{item.name}</strong>
                  <small>{owned ? (active ? localize('칠했어요', 'In use') : localize('칠하기', 'Use')) : <><Nut /> {item.cost}</>}</small>
                </Press>
              )
            })}
          </div>
        ) : (
          <ol className="ns-howto">
            <li><b className="is-gain">+ ×</b><span>{localize('초록 띠 기계는 로봇을 만들고, 빨간 띠 기계는 로봇을 줄여요.', 'Green-striped machines build robots. Red ones take them away.')}</span></li>
            <li><b>5+3</b><span>{localize('검사대에서는 문제의 답이 적힌 문으로 가요.', 'At inspection, go through the door with the answer.')}</span></li>
            <li><b>{localize('5대씩', '5s')}</b><span>{localize('포장기는 딱 떨어지면 한 상자를 더 주고, 남은 로봇은 내려요. 큰 숫자가 늘 좋은 건 아니에요!', 'Packers add a box for an exact fit and drop the extras. Bigger is not always better!')}</span></li>
            <li><b className="is-stop">{localize('멈춤', 'Slow')}</b><span>{localize('브레이크를 누르고 있으면 천천히 가요. 계산할 때 써 보세요.', 'Hold the brake to slow down while you work it out.')}</span></li>
            <li><b><Nut /></b><span>{localize('끝에서 로봇이 고장 난 기계를 고쳐요. 고장 난 곳보다 로봇이 많아야 해요.', 'At the end your robots fix a broken machine. Bring at least as many robots as faults.')}</span></li>
          </ol>
        )}
      </div>
    </div>
  )
}
