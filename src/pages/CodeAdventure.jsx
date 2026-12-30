import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import SoundButton from '../components/SoundButton'
import { useTouchLock } from '../hooks/useTouchLock'
import { keyOf } from '../lib/keys'
import { gameClock } from '../lib/gameClock'
import { localize } from '../lib/locale.js'
import { addCommand, cycleRepeat, firstOpen, keepUntilMistake, rate, readStars, runProgram } from '../lib/pixelCat'
import { createPixelCatAudio } from '../lib/pixelCatAudio'
import { LEVELS, LEVELS_PER_WORLD, WORLDS } from '../lib/pixelCatLevels'
import { SCREENS } from '../lib/pixelCatScreen'
import { createPixelCatStage } from '../lib/pixelCatStage'
import './CodeAdventure.css'

const SAVE_KEY = 'ian-pixelcat-v1'
const DIR_NAMES = { up: localize('위', 'Up'), down: localize('아래', 'Down'), left: localize('왼쪽', 'Left'), right: localize('오른쪽', 'Right') }
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
/** 액정 밖의 몸체와 버튼이 차지하는 자리(CSS px). */
const BODY = { tall: [{ x: 28, y: 204 }, { x: 28, y: 315 }], wide: [{ x: 308, y: 22 }, { x: 516, y: 120 }] }
/** CodeAdventure.css에서 버튼과 테두리가 커지는 조건과 같아야 한다. */
const ROOMY = { tall: '(min-height: 720px) and (max-aspect-ratio: 11/10)', wide: '(min-width: 1000px) and (min-height: 640px)' }

function loadSave() {
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
  const raw = read(SAVE_KEY)
  return { stars: readStars(raw, read('code-adventure-cleared')), muted: raw?.muted === true }
}

function mistakeLine(outcome, at, level) {
  if (outcome === 'bump') return localize(`${at + 1}번 명령에서 쿵! A로 고쳐요`, `Bonk at step ${at + 1}! A to fix`)
  return level.repeat ? localize('아직 별이 아니야. A로 이어 짜요', 'Not there yet. A to add more') : localize('별까지 더! A로 이어 짜요', 'Almost! A to add more')
}
function clearLine(level, earned) {
  if (earned === 3) return localize('완벽해! 최고의 프로그램이야', 'Perfect! The best program')
  if (level.gems.length) return localize('보석을 다 모으면 별이 세 개!', 'Get every gem for three stars!')
  return localize(`명령 ${level.best}개로도 갈 수 있어!`, `You can do it with ${level.best}!`)
}

/** 화면 크기에 맞춰 액정 한 점의 크기를 기기 픽셀의 정수배로 정한다. */
function measureBody(room) {
  const w = room.clientWidth, h = room.clientHeight, dpr = window.devicePixelRatio || 1, name = w > h * 1.1 ? 'wide' : 'tall', screen = SCREENS[name], rim = BODY[name][window.matchMedia(ROOMY[name]).matches ? 1 : 0]
  const fit = Math.min((w - rim.x) / screen.w, (h - rim.y) / screen.h) * dpr + 0.01
  return { name, px: Math.max(1, fit < 3 ? Math.floor(fit * 2) / 2 : Math.floor(fit)) / dpr, hair: 1 / dpr }
}

const Arrow = () => <svg viewBox="0 0 10 10" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M4 1h2v1h1v1h1v1h1v2H1V4h1V3h1V2h1z" /></svg>

export default function CodeAdventure() {
  const [save, setSave] = useState(loadSave)
  const [game, setGame] = useState(() => { const cursor = firstOpen(save.stars); return { screen: 'menu', cursor, world: LEVELS[cursor].world, level: LEVELS[cursor], program: [], mode: 'edit', mark: -1, line: '', earned: 0 } })
  const [body, setBody] = useState(null)
  const roomRef = useRef(null), canvasRef = useRef(null), stageRef = useRef(null), audioRef = useRef(null), resultRef = useRef(null)
  const gameRef = useRef(game), saveRef = useRef(save)
  useTouchLock(roomRef)

  const keep = useCallback((patch) => {
    saveRef.current = { ...saveRef.current, ...patch }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveRef.current)) } catch { /* 저장 없이도 놀 수 있다. */ }
    setSave(saveRef.current)
  }, [])
  const update = useCallback((patch) => { gameRef.current = { ...gameRef.current, ...patch }; setGame(gameRef.current) }, [])
  const play = useCallback((name, detail) => audioRef.current?.play(name, detail), [])

  const onStage = useEffectEvent((event) => {
    const { level, program } = gameRef.current
    if (event.type === 'beat') play('beat', event)
    if (event.type === 'step') { if (gameRef.current.mark !== event.index) update({ mark: event.index }); play('step') }
    if (event.type === 'gem') play('gem')
    if (event.type === 'bump') { play('bump'); navigator.vibrate?.(60) }
    if (event.type !== 'end') return
    if (event.outcome !== 'clear') {
      if (event.outcome === 'short') play('short')
      update({ mode: event.outcome, mark: event.at, line: mistakeLine(event.outcome, event.at, level) })
      return
    }
    const earned = rate(level, program, resultRef.current)
    keep({ stars: saveRef.current.stars.map((value, i) => (i === level.index ? Math.max(value, earned) : value)) })
    play('clear')
    for (let i = 0; i < earned; i++) gameClock.setTimeout(() => play('star', { nth: i }), 760 + i * 280)
    update({ mode: 'clear', mark: -1, earned, line: clearLine(level, earned) })
  })

  useEffect(() => {
    const audio = createPixelCatAudio(), stage = createPixelCatStage({ canvas: canvasRef.current, emit: (event) => onStage(event) })
    audio.setEnabled(!saveRef.current.muted)
    audioRef.current = audio; stageRef.current = stage
    return () => { stage.dispose(); audio.dispose() }
  }, [])

  useLayoutEffect(() => {
    const room = roomRef.current
    const fit = () => setBody((old) => { const next = measureBody(room); return old && old.name === next.name && old.px === next.px && old.hair === next.hair ? old : next })
    const observer = new ResizeObserver(fit)
    observer.observe(room); fit()
    return () => observer.disconnect()
  }, [])
  const shape = body?.name ?? 'tall'
  useEffect(() => { stageRef.current.reshape(shape) }, [shape])
  useEffect(() => { stageRef.current.show({ ...game, hint: game.level.hint, stars: save.stars }) }, [game, save.stars])

  const touch = useCallback(() => { audioRef.current?.unlock(); stageRef.current?.skipBoot() }, [])

  const openLevel = useCallback((index) => {
    const level = LEVELS[index]
    touch(); gameClock.clearTimeouts(); play('go')
    stageRef.current.home(level); stageRef.current.wipe()
    update({ screen: 'play', cursor: index, world: level.world, level, program: [], mode: 'edit', mark: -1, line: '', earned: 0 })
  }, [play, touch, update])

  const point = useCallback((index) => {
    const cursor = Math.max(0, Math.min(LEVELS.length - 1, index))
    touch(); play('move')
    update({ cursor, world: LEVELS[cursor].world, level: LEVELS[cursor] })
  }, [play, touch, update])

  const openMenu = useCallback(() => {
    touch(); gameClock.clearTimeouts(); play('undo')
    stageRef.current.home(gameRef.current.level); stageRef.current.wipe()
    update({ screen: 'menu', program: [], mode: 'edit', mark: -1, line: '' })
  }, [play, touch, update])

  /** 틀린 뒤에 무엇을 누르든, 맞은 데까지 남기고 다시 짜기로 돌아간다. */
  const repair = useCallback(() => {
    const { mode, level, program } = gameRef.current
    if (mode !== 'bump' && mode !== 'short') return false
    stageRef.current.home(level)
    update({ mode: 'edit', mark: -1, line: '', program: keepUntilMistake(program, resultRef.current) })
    return true
  }, [update])

  const press = useCallback((dir) => {
    const { screen, mode, cursor, world } = gameRef.current
    if (gameClock.isPaused()) return
    if (screen === 'menu') {
      if (dir === 'left' || dir === 'right') point(cursor + (dir === 'left' ? -1 : 1))
      else point(Math.max(0, Math.min(WORLDS.length - 1, world + (dir === 'up' ? -1 : 1))) * LEVELS_PER_WORLD + (cursor % LEVELS_PER_WORLD))
      return
    }
    if (screen !== 'play' || mode === 'run' || mode === 'clear') return
    touch(); repair()
    const { level, program } = gameRef.current, next = addCommand(level, program, dir)
    if (next === program) { play('full'); return }
    play('add', { dir }); update({ program: next })
  }, [play, point, repair, touch, update])

  const repeat = useCallback(() => {
    const { screen, mode, level, program } = gameRef.current
    if (screen !== 'play' || mode === 'run' || mode === 'clear' || !level.repeat) return
    touch(); repair()
    const next = cycleRepeat(level, gameRef.current.program)
    if (next === program && !program.length) { play('full'); return }
    play('repeat', { times: next.at(-1)?.times ?? 1 }); update({ program: next })
  }, [play, repair, touch, update])

  const undo = useCallback(() => {
    const { screen, mode, program } = gameRef.current
    if (screen !== 'play' || mode === 'run' || mode === 'clear') return
    touch(); play('undo')
    if (!repair()) update({ program: program.slice(0, -1) })
  }, [play, repair, touch, update])

  const wipeProgram = useCallback(() => {
    const { screen, mode, level } = gameRef.current
    if (screen !== 'play' || mode === 'run' || mode === 'clear') return
    touch(); play('undo'); stageRef.current.home(level)
    update({ program: [], mode: 'edit', mark: -1, line: '' })
  }, [play, touch, update])

  const confirm = useCallback(() => {
    const { screen, mode, level, program, cursor } = gameRef.current
    if (gameClock.isPaused()) return
    if (screen === 'menu') { openLevel(cursor); return }
    if (screen === 'ending') { openMenu(); return }
    if (mode === 'clear') {
      if (level.index < LEVELS.length - 1) openLevel(level.index + 1)
      else { gameClock.clearTimeouts(); play('ending'); stageRef.current.wipe(); update({ screen: 'ending', line: localize('서른 판을 모두 해냈어! 고양이가 별나라에 닿았어.', 'All thirty stages done! The cat has reached the stars.') }) }
      return
    }
    if (mode === 'run') return
    touch()
    if (repair()) { play('go'); return }
    if (!program.length) { play('full'); return }
    play('go')
    resultRef.current = runProgram(level, program)
    stageRef.current.run(level, resultRef.current)
    update({ mode: 'run', mark: 0, line: '' })
  }, [openLevel, openMenu, play, repair, touch, update])

  useEffect(() => {
    const onKey = (event) => {
      const dir = KEYS[event.key], act = dir ? () => press(dir) : { Enter: confirm, Backspace: undo, Escape: wipeProgram, x: repeat }[keyOf(event)]
      if (!act) return
      event.preventDefault()
      if (!event.repeat || dir) act()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirm, press, repeat, undo, wipeProgram])

  const toggleSound = () => { const muted = !save.muted; touch(); audioRef.current.setEnabled(!muted); keep({ muted }) }

  const { screen, mode, level, program, world, cursor } = game
  const inMenu = screen === 'menu', editing = screen === 'play' && mode !== 'run' && mode !== 'clear', menu = SCREENS[shape].menu
  const place = ({ x, y, w, h }) => ({ left: `calc(var(--px) * ${x})`, top: `calc(var(--px) * ${y})`, width: `calc(var(--px) * ${w})`, height: `calc(var(--px) * ${h})` })
  const aName = inMenu ? localize('고른 판 열기', 'Open this stage') : screen === 'ending' ? localize('처음 화면으로', 'Back to the title') : mode === 'clear' ? (level.index < LEVELS.length - 1 ? localize('다음 판', 'Next stage') : localize('마지막 이야기', 'See the ending')) : mode === 'edit' || mode === 'run' ? localize('실행', 'Run') : localize('고치기', 'Fix it')

  return (
    <div ref={roomRef} className="gb-room" data-phase={screen === 'play' ? 'playing' : screen} data-mode={mode} data-shape={shape} style={body ? { '--px': `${body.px}px`, '--hair': `${body.hair}px` } : undefined}>
      <section className="gb-shell" aria-label={localize('휴대용 게임기', 'Handheld game console')}>
        <i className="gb-screw" /><i className="gb-screw" /><i className="gb-screw" /><i className="gb-screw" />
        <div className="gb-bezel">
          <span className="gb-lamp" aria-hidden="true" />
          <div className="gb-lcd" style={{ width: `calc(var(--px) * ${SCREENS[shape].w})`, height: `calc(var(--px) * ${SCREENS[shape].h})` }}
            onClick={(event) => { if (event.target.closest('button')) return; if (screen === 'ending' || ['clear', 'bump', 'short'].includes(mode)) confirm(); else touch() }}>
            <canvas ref={canvasRef} className="gb-canvas" aria-hidden="true" />
            {inMenu && (
              <>
                <h1 className="gb-hidden">{localize('코딩 어드벤처', 'Code Adventure')}</h1>
                <button className="gb-hit" style={place({ x: menu.card.x, y: menu.card.y - 4, w: 34, h: menu.card.h })} disabled={world === 0} aria-label={localize('앞 월드', 'Previous world')} onClick={() => point((world - 1) * LEVELS_PER_WORLD)} />
                <button className="gb-hit" style={place({ x: menu.card.x + menu.card.w - 34, y: menu.card.y - 4, w: 34, h: menu.card.h })} disabled={world === WORLDS.length - 1} aria-label={localize('다음 월드', 'Next world')} onClick={() => point((world + 1) * LEVELS_PER_WORLD)} />
                {Array.from({ length: LEVELS_PER_WORLD }, (_, i) => {
                  const index = world * LEVELS_PER_WORLD + i
                  return <button key={i} className="gb-hit gb-stage" style={place({ ...menu.node, x: menu.node.x + menu.node.w * i })} aria-pressed={index === cursor} aria-label={localize(`${index + 1}판 ${LEVELS[index].name}, 별 ${save.stars[index]}개`, `Stage ${index + 1}, ${LEVELS[index].name}, ${save.stars[index]} stars`)} onClick={() => (index === cursor ? openLevel(index) : point(index))} />
                })}
                <button className="gb-hit" style={place(menu.start)} aria-label={localize('시작하기', 'Start')} onClick={() => openLevel(cursor)} />
              </>
            )}
            {screen === 'play' && (
              <ol className="gb-hidden" aria-label={localize('내 프로그램', 'My program')}>
                {program.map((command, i) => <li key={i} className="ca-command-item" aria-current={i === game.mark ? 'step' : undefined}>{DIR_NAMES[command.dir]}{command.times > 1 && ` ×${command.times}`}</li>)}
              </ol>
            )}
          </div>
        </div>

        <p className="gb-brand" aria-hidden="true">IAN<b>POCKET</b></p>

        <div className="gb-pad" role="group" aria-label={localize('십자키', 'Direction pad')}>
          {Object.entries(DIR_NAMES).map(([dir, name]) => <button key={dir} className={`gb-dir is-${dir}`} aria-label={name} disabled={!inMenu && !editing} onClick={() => press(dir)}><Arrow /></button>)}
          <button className="gb-times" aria-label={localize('마지막 명령 반복 바꾸기', 'Repeat the last command')} disabled={!editing || !level.repeat} onClick={repeat}>{!inMenu && level.repeat ? '×2' : ''}</button>
        </div>

        <div className="gb-ab">
          <div className="gb-round is-b"><button aria-label={localize('한 칸 취소', 'Undo')} disabled={!editing || !program.length} onClick={undo}>B</button><span aria-hidden="true">{localize('취소', 'Undo')}</span></div>
          <div className="gb-round is-a"><button aria-label={aName} disabled={mode === 'run'} onClick={confirm}>A</button><span aria-hidden="true">{localize('실행', 'Run')}</span></div>
        </div>

        <div className="gb-pills">
          <div className="gb-pill"><button aria-label={localize('모두 지우기', 'Clear all')} disabled={!editing || !program.length} onClick={wipeProgram} /><span aria-hidden="true">{localize('지우기', 'Clear')}</span></div>
          <div className="gb-pill"><button aria-label={inMenu ? localize('처음부터 하기', 'Play from the first stage') : localize('레벨 선택 메뉴', 'Level menu')} onClick={() => (inMenu ? openLevel(0) : openMenu())} /><span aria-hidden="true">{localize('메뉴', 'Menu')}</span></div>
          <SoundButton className="gb-sound" muted={save.muted} onToggle={toggleSound} />
        </div>
        <i className="gb-speaker" />
      </section>
      <p className="gb-hidden" role="status">{screen === 'play' ? game.line || (program.length ? '' : level.hint) : ''}</p>
    </div>
  )
}
