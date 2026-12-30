import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { readOldBest } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { keepPlaying, move, newGame, pack, parseSave, topValue, undo } from '../lib/blocks2048'
import { createBlockAudio } from '../lib/blocks2048Audio'
import { materialOf, MATERIALS, OPEN_SHELF } from '../lib/blocks2048Materials'
import { createBlockScene } from '../lib/blocks2048Scene'
import { gameClock } from '../lib/gameClock'
import { localize } from '../lib/locale.js'
import './SongIan.css'

const SAVE_KEY = 'ian-2048-v2'
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
const SWIPE = 22, HIT_AT = 0.13

function load() {
  let raw = null
  try { raw = JSON.parse(localStorage.getItem(SAVE_KEY)) } catch { /* 저장을 못 읽으면 처음부터 논다. */ }
  const save = parseSave(raw, readOldBest('2048-best')), game = save.game ?? newGame()
  return { game, best: Math.max(save.best, game.score), top: Math.max(save.top, topValue(game.tiles)), muted: save.muted }
}

function Sample({ item, made, chosen, onPick, sceneRef, version }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!made || !version) return
    // 한꺼번에 구우면 첫 화면이 멈추니 하나씩 차례로 찍는다.
    const timer = window.setTimeout(() => sceneRef.current?.portrait(item.value, ref.current), 60 + Math.log2(item.value) * 45)
    return () => window.clearTimeout(timer)
  }, [item, made, sceneRef, version])
  return (
    <li>
      <button className={`t48-sample${made ? ' is-made' : ''}`} aria-pressed={chosen} onClick={() => onPick(item.value)} style={{ '--flat': item.flat[0], '--flat-ink': item.flat[1] }}
        aria-label={made ? `${item.name}, ${item.value}` : localize(`${item.value}, 아직 만들지 않음`, `${item.value}, not made yet`)}>
        {made ? <canvas ref={ref} width="128" height="128" aria-hidden="true" /> : <span aria-hidden="true">{item.value}</span>}
      </button>
    </li>
  )
}

function Ending({ status, score, top, isRecord, onKeep, onAgain, onUndo }) {
  const ref = useRef(null), won = status === 'won', item = materialOf(top)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return (
    <section ref={ref} tabIndex={-1} className="t48-ending" role="dialog" aria-labelledby="t48-ending-title">
      <h2 id="t48-ending-title">{won ? localize('다이아몬드 완성', 'You made a diamond') : localize('더 밀 곳이 없어요', 'No moves left')}</h2>
      <p>{won ? localize('소나무 토막에서 시작해 2048까지 왔어요.', 'From a block of pine all the way to 2048.') : localize(`이번 판에서 만든 가장 귀한 블록, ${item.name} ${top}.`, `Your finest block was ${item.name.toLowerCase()}, ${top}.`)}</p>
      <p className="t48-ending-score"><strong>{score.toLocaleString()}</strong>{localize('점', score === 1 ? ' point' : ' points')}{isRecord && <em>{localize('최고 기록', 'New best')}</em>}</p>
      <div className="t48-ending-actions">
        {won ? <button className="t48-button is-solid" onClick={onKeep}>{localize('계속하기', 'Keep playing')}</button> : <button className="t48-button is-solid" onClick={onAgain}>{localize('다시 하기', 'Play again')}</button>}
        {won ? <button className="t48-button" onClick={onAgain}>{localize('처음부터', 'Start over')}</button> : onUndo && <button className="t48-button" onClick={onUndo}>{localize('한 수 무르기', 'Take back one move')}</button>}
        <Link className="t48-button" to="/">{localize('그만하기', 'Quit')}</Link>
      </div>
    </section>
  )
}

export default function SongIan() {
  const [state, setState] = useState(load)
  const [picked, setPicked] = useState(null)
  const [fresh, setFresh] = useState(0)
  const [ending, setEnding] = useState(() => (state.game.status === 'playing' ? null : state.game.status))
  const [flat, setFlat] = useState(false)
  const [version, setVersion] = useState(0)
  const [studio, setStudio] = useState(0)
  const stateRef = useRef(state), containerRef = useRef(null), canvasRef = useRef(null), slotRef = useRef(null), sceneRef = useRef(null), audioRef = useRef(null)
  const [startBest, setStartBest] = useState(state.best)
  useTouchLock(containerRef)
  const { game, best, top, muted } = state

  const commit = useCallback((patch) => {
    const next = { ...stateRef.current, ...patch }
    stateRef.current = next
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ best: next.best, top: next.top, muted: next.muted, game: pack(next.game) })) } catch { /* 저장 없이도 놀 수 있다. */ }
    setState(next)
  }, [])

  // 글자와 단추를 먼저 보여 준 다음 무대를 세운다.
  useEffect(() => {
    let close = null
    const frame = window.requestAnimationFrame(() => { close = raise() })
    function raise() {
      const container = containerRef.current, canvas = canvasRef.current, slot = slotRef.current
      let scene = null, size = ''
      try { scene = createBlockScene(canvas) } catch { setFlat(true); return null } // WebGL이 없으면 글자 타일로 논다.
      sceneRef.current = scene
      const layout = () => {
        const area = container.getBoundingClientRect(), box = slot.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
        const now = [area.width, area.height, box.left - area.left, box.top - area.top, box.width, box.height, dpr].map(Math.round).join()
        if (!area.width || !box.height || now === size) return
        size = now
        scene.layout({ width: area.width, height: area.height, dpr, slot: { left: box.left - area.left, top: box.top - area.top, width: box.width, height: box.height } })
      }
      layout()
      scene.open(stateRef.current.game.tiles).then(() => setVersion((n) => n + 1))
      let waiting = 0
      const observer = new ResizeObserver(() => { window.cancelAnimationFrame(waiting); waiting = window.requestAnimationFrame(layout) })
      observer.observe(container); observer.observe(slot)
      const lost = (event) => { event.preventDefault(); setFlat(true) }, back = () => { setFlat(false); setStudio((n) => n + 1) } // 조명을 구워 둔 그림도 함께 사라지므로 무대를 처음부터 다시 세운다.
      canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back)
      return () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); observer.disconnect(); window.cancelAnimationFrame(waiting); scene.dispose(); sceneRef.current = null }
    }
    return () => { window.cancelAnimationFrame(frame); close?.() }
  }, [studio])

  useEffect(() => {
    const audio = createBlockAudio()
    audio.setEnabled(!stateRef.current.muted)
    audioRef.current = audio
    return () => audio.dispose()
  }, [])

  const place = useCallback((next) => {
    gameClock.clearTimeouts()
    setEnding(null); setFresh(0); setPicked(null)
    commit({ game: next })
    sceneRef.current?.show(next.tiles)
  }, [commit])

  const restart = useCallback(() => { setStartBest(stateRef.current.best); audioRef.current?.unlock(); place(newGame()) }, [place])
  const takeBack = useCallback(() => {
    const previous = undo(stateRef.current.game)
    if (previous) { place(previous); audioRef.current?.play('back') }
  }, [place])
  const goOn = useCallback(() => {
    const next = keepPlaying(stateRef.current.game)
    place(next)
    if (next.status === 'over') setEnding('over')
  }, [place])

  const push = useCallback((direction) => {
    if (gameClock.isPaused()) return
    const result = move(stateRef.current.game, direction)
    if (!result) return
    const audio = audioRef.current, next = result.game, high = topValue(next.tiles), before = stateRef.current.top
    sceneRef.current?.play({ ...result, tiles: next.tiles }, direction)
    commit({ game: next, best: Math.max(stateRef.current.best, next.score), top: Math.max(before, high) })
    setPicked(null)
    if (high > before) { setFresh(high); navigator.vibrate?.(24) }
    audio?.unlock(); audio?.play('slide')
    const loudest = [...result.merges].sort((a, b) => b.value - a.value).slice(0, 2)
    loudest.forEach(({ value }, i) => audio?.play('hit', { key: materialOf(value).key, delay: HIT_AT + i * 0.05 }))
    if (!loudest.length) audio?.play('set', { delay: 0.34 })
    if (next.status !== 'playing') {
      if (next.status === 'over') audio?.play('over')
      gameClock.setTimeout(() => setEnding(next.status), 900)
    }
  }, [commit])

  useEffect(() => {
    const onKey = (event) => {
      if (KEYS[event.key]) { event.preventDefault(); push(KEYS[event.key]) }
      else if (event.key === 'Backspace') { event.preventDefault(); takeBack() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [push, takeBack])

  // 손가락을 뗄 때까지 기다리지 않고, 방향이 정해지는 순간 민다.
  const swipe = useRef(null)
  const onDown = (event) => {
    if (!event.isPrimary || event.button !== 0) return
    swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
    audioRef.current?.unlock() // 첫 소리 준비가 블록이 움직이는 순간과 겹치지 않게 미리 연다.
  }
  const onMove = (event) => {
    const start = swipe.current
    if (!start || event.pointerId !== start.id) return
    const dx = event.clientX - start.x, dy = event.clientY - start.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return
    swipe.current = null
    push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
  }
  const onLift = () => { swipe.current = null }

  const toggleSound = () => {
    const quiet = !stateRef.current.muted
    audioRef.current?.unlock(); audioRef.current?.setEnabled(!quiet)
    commit({ muted: quiet })
  }
  const pick = (value) => {
    setPicked(value)
    if (value > top) return
    audioRef.current?.unlock(); audioRef.current?.play('hit', { key: materialOf(value).key })
  }

  const shelf = MATERIALS.filter(({ value }, i) => i < OPEN_SHELF || value <= top)
  const shown = picked ?? topValue(game.tiles), item = materialOf(shown), known = shown <= top
  return (
    <div ref={containerRef} className={`t48-container${flat ? ' is-flat' : ''}`} data-phase={ending ?? 'playing'}>
      <div className="t48-field" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onLift} onPointerCancel={onLift}>
        <canvas ref={canvasRef} className="t48-canvas" aria-hidden="true" />
      </div>
      <header className="t48-head">
        <h1>2048</h1>
        <dl>
          <div><dt>{localize('점수', 'Score')}</dt><dd className="t48-score-value">{game.score.toLocaleString()}</dd></div>
          <div><dt>{localize('최고', 'Best')}</dt><dd className="t48-score-value">{best.toLocaleString()}</dd></div>
        </dl>
      </header>
      <div ref={slotRef} className="t48-board" role="group" aria-label={localize('블록 판', 'Block tray')}>
        <div className="t48-tiles">
          {[...game.tiles].sort((a, b) => a.r - b.r || a.c - b.c).map(({ id, value, r, c }) => <span key={id} className="t48-tile" style={{ gridArea: `${r + 1} / ${c + 1}`, '--flat': materialOf(value).flat[0], '--flat-ink': materialOf(value).flat[1] }}>{value}</span>)}
        </div>
      </div>
      <div className="t48-label" role="status">
        <h2>{known ? item.name : localize('아직 비어 있어요', 'Still empty')}<b>{shown}</b>{fresh === shown && <em>{localize('처음 만들었어요', 'First one')}</em>}</h2>
        <p>{known ? item.fact : localize(`${shown / 2} 두 개를 합치면 이 자리가 채워져요.`, `Merge two ${shown / 2}s to fill this spot.`)}</p>
      </div>
      <ul className="t48-shelf" aria-label={localize('재질 표본', 'Material samples')} style={{ '--cols': shelf.length > 12 ? 7 : 6 }}>
        {shelf.map((sample) => <Sample key={sample.value} item={sample} made={sample.value <= top} chosen={shown === sample.value} onPick={pick} sceneRef={sceneRef} version={flat ? 0 : version} />)}
      </ul>
      <div className="t48-tools">
        <button className="t48-button" onClick={restart}>{localize('새 게임', 'New game')}</button>
        <button className="t48-button" onClick={takeBack} disabled={!game.previous}>{localize('되돌리기', 'Undo')}</button>
        <SoundButton className="t48-button t48-sound" muted={muted} onToggle={toggleSound} />
      </div>
      {ending && <Ending status={ending} score={game.score} top={topValue(game.tiles)} isRecord={game.score > 0 && game.score >= best && best > startBest} onKeep={goOn} onAgain={restart} onUndo={game.previous ? takeBack : null} />}
    </div>
  )
}
