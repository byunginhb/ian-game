import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { count, readOldBest } from '../hooks/useArcade'
import { createFruitAudio } from '../lib/fruitAudio'
import { parseSave, ROUND } from '../lib/fruitRules'
import { createFruitStage } from '../lib/fruitStage'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { localize } from '../lib/locale.js'
import './FruitSlash.css'

const SAVE = 'ian-fruit-v1'
const MOVES = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', ' ': 'cut' }
const number = (value) => value.toLocaleString('en-US')

function load() {
  let raw = {}
  try { raw = JSON.parse(localStorage.getItem(SAVE)) ?? {} } catch { /* 저장을 못 읽으면 처음부터 논다. */ }
  return { ...parseSave(raw, count(readOldBest('fruit-slash-best'))), muted: raw.muted === true }
}

function Film({ source }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.getContext('2d').drawImage(source, 0, 0) }, [source])
  return <canvas ref={ref} className="fs-film" width={source.width} height={source.height} role="img" aria-label={localize('이번 판 가장 멋진 순간을 찍은 사진', 'Photo of your best moment this round')} />
}

export default function FruitSlash() {
  const [phase, setPhase] = useState('menu')
  const [save, setSave] = useState(load)
  const [hud, setHud] = useState({ score: 0, left: ROUND, combo: 0 })
  const [note, setNote] = useState(null)
  const [result, setResult] = useState(null)
  const [broken, setBroken] = useState(false)
  const [run, setRun] = useState(0) // 그래픽이 끊기면 무대를 처음부터 다시 세운다.
  const saveRef = useRef(save), phaseRef = useRef('menu'), stageRef = useRef(null), audioRef = useRef(null), swingAt = useRef(0)
  const areaRef = useRef(null), canvasRef = useRef(null), cursorRef = useRef(null), speedRef = useRef(null), titleRef = useRef(null)

  const go = (next) => { phaseRef.current = next; setPhase(next) }
  const keep = (patch) => {
    saveRef.current = { ...saveRef.current, ...patch }
    try { localStorage.setItem(SAVE, JSON.stringify(saveRef.current)) } catch { /* 저장 없이도 놀 수 있다. */ }
    setSave(saveRef.current)
  }
  const say = (text, tone = '') => setNote({ text, tone, id: gameClock.now() + Math.random() })

  const onEvent = useEffectEvent((event) => {
    const play = (...args) => audioRef.current?.play(...args)
    const { score, left, combo } = stageRef.current.round().view()
    if (event.type === 'second') { setHud({ score, left: event.left, combo }); if (event.left <= 5 && event.left > 0) play('tick') }
    if (event.type === 'cut') { play('cut', event); setHud({ score, left: Math.ceil(left), combo: event.combo }); if (event.item.kind === 'gold') say(localize(`황금 사과 +${event.gained}`, `Golden apple +${event.gained}`), 'gold'); if (event.combo % 5 === 0) navigator.vibrate?.(12) }
    if (event.type === 'calm') setHud({ score, left: Math.ceil(left), combo: 0 })
    if (event.type === 'slow') play('slow')
    if (event.type === 'launch' && event.first) say(localize('뜨거운 전구는 베지 마세요', 'Don’t cut the hot bulb'), 'bulb')
    if (event.type === 'bulb') { play('bulb'); navigator.vibrate?.(60); setHud({ score, left: Math.ceil(left), combo: 0 }); say(event.lost ? localize(`전구가 깨졌어요 −${event.lost}`, `Bulb smashed −${event.lost}`) : localize('전구가 깨졌어요', 'Bulb smashed'), 'bulb') }
    if (event.type === 'rush') { play('rush'); say(localize('과일 폭주!', 'Fruit frenzy!'), 'rush') }
    if (event.type === 'over') {
      const isBest = event.score > saveRef.current.best
      if (isBest) keep({ best: event.score })
      play('over'); setNote(null)
      setResult({ ...event.tally, score: event.score, isBest, film: stageRef.current.filmed ? stageRef.current.film : null })
      go('ended')
    }
  })
  const onFrame = useEffectEvent(({ slow, cursor }) => {
    const mark = cursorRef.current
    if (mark) { mark.hidden = !cursor || phaseRef.current !== 'playing'; if (cursor) mark.style.transform = `translate(${cursor[0]}px, ${cursor[1]}px)` }
    const text = slow < 0.5 ? '10,000' : '240'
    if (speedRef.current && speedRef.current.textContent !== text) { speedRef.current.textContent = text; areaRef.current.dataset.slow = slow < 0.5 }
  })

  useEffect(() => {
    const audio = createFruitAudio()
    audio.setEnabled(!saveRef.current.muted); audioRef.current = audio
    return () => audio.dispose()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current, area = areaRef.current
    let stage
    try { stage = createFruitStage({ canvas, emit: (event) => onEvent(event), onFrame: (state) => onFrame(state) }) } catch { const wait = window.setTimeout(() => setBroken(true)); return () => window.clearTimeout(wait) }
    stageRef.current = stage
    if (import.meta.env.DEV || new URLSearchParams(window.location.search).has('probe')) canvas.probe = stage
    const fit = () => {
      const top = area.getBoundingClientRect().top, title = area.querySelector('.fs-intro h1')?.getBoundingClientRect(), words = area.querySelector('.fs-intro p')?.getBoundingClientRect()
      stage.layout(area.clientWidth, area.clientHeight, window.devicePixelRatio, title && words ? [title.bottom - top, words.top - top] : undefined)
    }
    let timer = null
    const watcher = new ResizeObserver(() => { window.clearTimeout(timer); timer = window.setTimeout(fit, 60) })
    watcher.observe(area); fit()
    const lost = (event) => { event.preventDefault() }
    const found = () => { phaseRef.current = 'menu'; setPhase('menu'); setRun((value) => value + 1) }
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', found)
    return () => { watcher.disconnect(); window.clearTimeout(timer); canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', found); stage.dispose(); stageRef.current = null }
  }, [run])

  const start = () => {
    if (!stageRef.current) return
    audioRef.current.unlock(); audioRef.current.play('start')
    stageRef.current.start()
    setHud({ score: 0, left: ROUND, combo: 0 }); setResult(null); setNote(null)
    go('playing')
  }
  const toggleSound = () => { const muted = !saveRef.current.muted; audioRef.current.unlock(); audioRef.current.setEnabled(!muted); keep({ muted }) }

  const onKey = useEffectEvent((event, down) => {
    const key = keyOf(event), name = MOVES[key] ?? MOVES[key.toLowerCase?.()], inside = event.target.closest?.('button, a')
    if (!down) { if (name) stageRef.current?.key(name, false); return }
    if (inside || event.metaKey || event.ctrlKey || event.altKey) return
    if (name && phaseRef.current === 'playing') { event.preventDefault(); stageRef.current.key(name, true) }
    else if (!event.repeat && ((key === 'Enter' && phaseRef.current !== 'playing') || key === 'r')) { event.preventDefault(); start() }
  })

  useEffect(() => {
    const area = areaRef.current, at = (event) => { const box = area.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top] }
    const live = () => phaseRef.current === 'playing' && !gameClock.isPaused()
    const down = (event) => {
      if (!live() || event.button > 0 || event.target.closest('button, a')) return
      stageRef.current.press(event.pointerId, ...at(event))
      try { area.setPointerCapture(event.pointerId) } catch { /* 이미 뗀 손가락 */ }
    }
    const move = (event) => {
      if (!live()) return
      // 화면이 한 번 그려지는 사이에 지나간 자리까지 모두 잇는다.
      const steps = event.getCoalescedEvents?.() ?? []
      for (const one of steps.length ? steps : [event]) stageRef.current?.move(event.pointerId, ...at(one))
      if (Math.hypot(event.movementX, event.movementY) > 26 && gameClock.now() - swingAt.current > 260) { swingAt.current = gameClock.now(); audioRef.current.play('swing') }
    }
    const up = (event) => { if (event.type === 'pointerup' && live()) stageRef.current?.move(event.pointerId, ...at(event)); stageRef.current?.lift(event.pointerId) }
    const still = (event) => { if (event.cancelable && phaseRef.current === 'playing' && !event.target.closest('button, a')) event.preventDefault() }
    const keyDown = (event) => onKey(event, true), keyUp = (event) => onKey(event, false), blur = () => stageRef.current?.letGo()
    // 전화나 앱 전환으로 멈춘 소리는 손을 뗄 때마다 다시 깨운다.
    const wake = () => { if (!gameClock.isPaused()) audioRef.current?.unlock() }
    area.addEventListener('pointerdown', down); area.addEventListener('pointermove', move); area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up)
    // 아이폰이 빠른 손짓을 화면 밀기로 가져가지 못하게 한다.
    area.addEventListener('touchstart', still, { passive: false }); area.addEventListener('touchmove', still, { passive: false })
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp); window.addEventListener('blur', blur); window.addEventListener('pointerup', wake)
    return () => {
      area.removeEventListener('pointerdown', down); area.removeEventListener('pointermove', move); area.removeEventListener('pointerup', up); area.removeEventListener('pointercancel', up)
      area.removeEventListener('touchstart', still); area.removeEventListener('touchmove', still)
      window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp); window.removeEventListener('blur', blur); window.removeEventListener('pointerup', wake)
    }
  }, [])
  // 단추가 아니라 제목으로 옮긴다. 스페이스를 누른 채 끝나도 결과를 건너뛰지 않는다.
  useEffect(() => { if (phase === 'ended') titleRef.current?.focus({ preventScroll: true }) }, [phase])

  return (
    <div className="fs-container" data-phase={phase}>
      <div ref={areaRef} className="fs-area" data-slow="false">
        <canvas key={run} ref={canvasRef} className="fs-canvas" aria-hidden="true" />
        <i ref={cursorRef} className="fs-aim" hidden aria-hidden="true" />
        <span className="fs-frame" aria-hidden="true" />

        {phase === 'playing' && (
          <div className="fs-hud">
            <p className="fs-score"><span>{localize('점수', 'Score')}</span><strong>{number(hud.score)}</strong></p>
            <p className="fs-clock"><span>{localize('남은 시간', 'Time')}</span><strong className="fs-time" data-hurry={hud.left <= 5 || undefined}>{hud.left}</strong></p>
            {hud.combo >= 3 && <p className="fs-combo" key={hud.combo}><strong>{hud.combo}</strong>{localize('콤보', ' combo')}</p>}
          </div>
        )}
        {phase === 'playing' && note && <p key={note.id} className={`fs-note is-${note.tone}`} role="status" onAnimationEnd={() => setNote(null)}>{note.text}</p>}
        <p className="fs-camera" aria-hidden="true"><i />{localize('초당', '')} <b ref={speedRef}>240</b>{localize('장', ' fps')}</p>
        <SoundButton className="fs-sound" muted={save.muted} onToggle={toggleSound} />

        {phase === 'menu' && !broken && (
          <section className="fs-intro">
            <h1>{localize('과일 닌자', 'Fruit Slash')}</h1>
            <p>{localize('30초 동안 과일을 마음껏 베어요.', 'Slice flying fruit for 30 seconds.')}<br />{localize('한 번에 셋이면 초고속 촬영!', 'Three in one swipe rolls the high-speed camera!')}</p>
            <button type="button" className="fs-button" onClick={start}>{localize('시작', 'Start')}</button>
            {save.best > 0 && <p className="fs-best">{localize('최고', 'Best')} <b>{number(save.best)}</b></p>}
          </section>
        )}
        {phase === 'ended' && result && (
          <section className="fs-result" role="dialog" aria-labelledby="fs-result-title" data-film={result.film ? '' : undefined}>
            {result.film && <Film source={result.film} />}
            <div className="fs-sheet">
              <h2 ref={titleRef} id="fs-result-title" tabIndex={-1}>{result.isBest ? localize('새 최고 기록!', 'New best!') : localize('촬영 끝!', 'That’s a wrap!')}</h2>
              <p className="fs-total">{number(result.score)}</p>
              <p className="fs-tally">{localize(`과일 ${result.cut}개 · 최고 ${result.bestCombo}콤보`, `${result.cut} fruit · ${result.bestCombo} best combo`)}<br />{localize(`초고속 컷 ${result.slow}장 · 최고 점수 ${number(save.best)}`, `${result.slow} high-speed shots · Best ${number(save.best)}`)}</p>
              <button type="button" className="fs-button" onClick={start}>{localize('다시 베기', 'Slice again')}</button>
            </div>
          </section>
        )}
        {broken && (
          <section className="fs-intro fs-broken">
            <h1>{localize('과일 닌자', 'Fruit Slash')}</h1>
            <p>{localize('이 기기에서는 3D 화면을 열 수 없어요. 브라우저를 업데이트하거나 다른 기기에서 열어 주세요.', 'This device can’t show 3D graphics. Update your browser or try another device.')}</p>
            <Link to="/" className="fs-button">{localize('게임 목록으로', 'Back to games')}</Link>
          </section>
        )}
      </div>
    </div>
  )
}
