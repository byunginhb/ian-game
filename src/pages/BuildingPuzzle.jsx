import { useState, useRef, useEffect, useCallback } from 'react'
import { localize as t } from '../lib/locale.js'
import { gameClock } from '../lib/gameClock.js'
import {
  CARD_COUNT, FACE_COUNT, MODES, SIZE, cardPuzzle, cardGoal, validGoal, makePuzzle,
  sameBoard, destinations, slide, recordRoute, hintMove, matchCount, readProgress, saveProgress,
} from '../lib/buildingPuzzle.js'
import './BuildingPuzzle.css'

const SHAPES = ['', 'circle', 'square', 'triangle']
const shapeName = value => [t('빈칸', 'Empty'), t('동그라미', 'Circle'), t('네모', 'Square'), t('세모', 'Triangle')][value]
const labels = { easy: t('쉬움', 'Easy'), medium: t('중간', 'Medium'), hard: t('강함', 'Hard') }
const modeIcons = { easy: '🌱', medium: '🪴', hard: '⭐' }
const getStorage = () => { try { return window.localStorage } catch { return null } }
const newSession = puzzle => ({ puzzle, route: puzzle.route, history: [], last: null })
const faceLabel = side => side ? t('뒷면', 'Back') : t('앞면', 'Front')
const faceKey = (card, side) => card * 2 + side
const showCard = () => document.querySelector('.bbp-goal-card')?.scrollIntoView({ block: 'start', behavior: 'auto' })

function Shape({ value }) {
  if (!value) return null
  return <span className={`bbp-shape bbp-shape-${SHAPES[value]}`} aria-hidden="true">
    <svg viewBox="0 0 64 64" focusable="false">
      {value === 1 && <><circle cx="32" cy="35" r="22" fill="#873a27" opacity=".35"/><circle cx="32" cy="30" r="22" fill="#fff5da"/><path d="M15 23a18 18 0 0 1 23-10" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"/></>}
      {value === 2 && <><rect x="10" y="15" width="44" height="44" rx="8" fill="#174334" opacity=".3"/><rect x="10" y="10" width="44" height="44" rx="8" fill="#e4ffe9"/><path d="M17 30V20q0-4 4-4h19" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round"/></>}
      {value === 3 && <><path d="M32 10 58 55H6Z" strokeLinejoin="round" stroke="#283c8f" strokeWidth="3" fill="#283c8f" opacity=".35"/><path d="M32 5 58 50H6Z" strokeLinejoin="round" stroke="#eaf1ff" strokeWidth="4" fill="#eaf1ff"/><path d="m32 13-8 14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"/></>}
    </svg>
  </span>
}

function Picture({ board, mini = false }) {
  return <div className={`bbp-picture${mini ? ' bbp-mini' : ''}`} aria-label={t('카드의 목표 모양', 'Target shape on card')}>
    {board.map((value, index) => <span key={index} className={`bbp-picture-cell${value ? ' filled' : ''}`} data-shape={value}><Shape value={value}/></span>)}
  </div>
}

function SlideBoard({ board, goal, compare, selected, hint, last, solved, onChoose, onSlide, disabled }) {
  const dragStart = useRef(null)
  const suppressClick = useRef(null)
  const valid = selected === null ? [] : destinations(board, selected)

  const down = event => {
    const cell = event.target.closest('[data-slide-index]')
    const from = Number(cell?.dataset.slideIndex)
    if (cell && board[from] && !disabled && event.button === 0) dragStart.current = { from, x: event.clientX, y: event.clientY, pointer: event.pointerId }
    else dragStart.current = null
  }
  const up = event => {
    const start = dragStart.current
    dragStart.current = null
    if (!start || start.pointer !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) < 12) return
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-slide-index]')
    const to = Number(cell?.dataset.slideIndex)
    if (cell && event.currentTarget.contains(cell)) {
      suppressClick.current = { from: start.from, to, stamp: event.timeStamp }
      if (destinations(board, start.from).includes(to)) onSlide(start.from, to)
      else onChoose(start.from)
    }
  }
  const tap = (event, index) => {
    const ignored = suppressClick.current
    suppressClick.current = null
    if (event.detail !== 0 && ignored && event.timeStamp - ignored.stamp < 250 && [ignored.from, ignored.to].includes(index)) return
    onChoose(index)
  }
  const keyMove = (event, index) => {
    const offsets = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 }
    const offset = offsets[event.key]
    if (offset === undefined || !board[index] || disabled) return
    if (destinations(board, index).includes(index + offset)) {
      event.preventDefault()
      onSlide(index, index + offset)
      event.currentTarget.parentElement.querySelector(`[data-slide-index="${index + offset}"]`)?.focus()
    }
  }

  return <div className={`bbp-rail-board${solved ? ' is-complete' : ''}`} data-testid="building-board" role="group" aria-label={t('네 줄 슬라이드 퍼즐', 'Four-rail slide puzzle')} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { dragStart.current = null }}>
    {[0, 1, 2, 3].map(i => <span className="bbp-rail" key={i} style={{ gridColumn: i + 1 }} aria-hidden="true" />)}
    {board.map((value, index) => {
      const here = last?.to === index
      const style = here ? { '--from-x': `${(last.from % SIZE - index % SIZE) * 112}%`, '--from-y': `${(Math.floor(last.from / SIZE) - Math.floor(index / SIZE)) * 112}%` } : undefined
      return <button type="button" key={index} data-slide-index={index} data-shape={value} data-selectable={valid.includes(index) ? 'true' : undefined}
        aria-label={`${Math.floor(index / SIZE) + 1}${t('층', ' row')}, ${index % SIZE + 1}${t('줄', ' rail')}, ${shapeName(value)}`}
        aria-pressed={selected === index} disabled={disabled} onClick={e => tap(e, index)} onKeyDown={e => keyMove(e, index)}
        className={`bbp-slot${value ? ' filled' : ' vacant'}${selected === index ? ' is-selected' : ''}${valid.includes(index) ? ' is-destination' : ''}${hint?.from === index || hint?.to === index ? ' is-hint' : ''}${compare && (value || goal[index]) ? (value === goal[index] ? ' is-correct' : ' is-mismatch') : ''}`}>
        {value ? <span className={`bbp-tile${here ? ' is-sliding' : ''}`} key={here ? last.token : `tile-${value}`} style={style}><Shape value={value}/></span> : <span className="bbp-vacant-dot" aria-hidden="true">{valid.includes(index) ? '↳' : '+'}</span>}
      </button>
    })}
  </div>
}

function CardDeck({ card, side, mode, progress, onSelect }) {
  return <details className="bbp-deck">
    <summary><span>▦ {t('카드 골라보기', 'Choose a card')}</span><strong>{progress[mode].length}/{FACE_COUNT}</strong><span aria-hidden="true">⌄</span></summary>
    <p>{t('앞면과 뒷면을 모두 완성해 보세요. 원하는 카드부터 풀어도 좋아요!', 'Finish both sides. You can play any card in the deck!')}</p>
    <div className="bbp-deck-grid">{Array.from({ length: CARD_COUNT }, (_, index) => <button key={index} onClick={event => { event.currentTarget.closest('details').open = false; onSelect(index, 0); showCard() }} aria-pressed={card === index} aria-label={`${t('카드', 'Card')} ${index + 1}`} className={card === index ? 'is-current' : ''}>
      <Picture board={cardGoal(index, 0)} mini/>
      <span>{String(index + 1).padStart(2, '0')}</span>
      <span className="bbp-side-dots" aria-label={`${faceLabel(0)} ${progress[mode].includes(faceKey(index, 0)) ? '✓' : '○'}, ${faceLabel(1)} ${progress[mode].includes(faceKey(index, 1)) ? '✓' : '○'}`}>
        {[0, 1].map(s => <i key={s} className={progress[mode].includes(faceKey(index, s)) ? 'complete' : card === index && side === s ? 'current' : ''}>{progress[mode].includes(faceKey(index, s)) ? '✓' : ['A', 'B'][s]}</i>)}
      </span>
    </button>)}</div>
  </details>
}

export default function BuildingPuzzle() {
  const [mode, setMode] = useState('easy')
  const [card, setCard] = useState(0)
  const [side, setSide] = useState(0)
  const [progress, setProgress] = useState(() => readProgress(getStorage()))
  const [session, setSession] = useState(() => newSession(cardPuzzle(0, 0, 'easy')))
  const [selected, setSelected] = useState(null)
  const [hint, setHint] = useState(null)
  const [compare, setCompare] = useState(false)
  const [free, setFree] = useState(false)
  const [editing, setEditing] = useState(false)
  const [design, setDesign] = useState(() => cardGoal(1, 0))
  const [brush, setBrush] = useState(1)
  const [auto, setAuto] = useState(false)
  const [notice, setNotice] = useState('')
  const [robotSolved, setRobotSolved] = useState(false)
  const [sound, setSound] = useState(() => { try { return getStorage()?.getItem('ian-building-sound') !== 'off' } catch { return true } })
  const audio = useRef(null)
  const token = useRef(0)
  const playFeedback = useCallback((complete = false) => {
    if (!sound) return
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      const context = audio.current || (audio.current = new Audio())
      if (context.state === 'suspended') context.resume().catch(() => {})
      const notes = complete ? [523.25, 659.25, 783.99] : [440]
      for (const [i, frequency] of notes.entries()) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const time = context.currentTime + i * .075
        oscillator.type = 'sine'; oscillator.frequency.value = frequency
        gain.gain.setValueAtTime(.001, time); gain.gain.exponentialRampToValueAtTime(complete ? .047 : .025, time + .012); gain.gain.exponentialRampToValueAtTime(.001, time + .14)
        oscillator.connect(gain); gain.connect(context.destination)
        oscillator.start(time); oscillator.stop(time + .15)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
      }
    } catch { /* Audio is optional; the puzzle works without it. */ }
  }, [sound])
  useEffect(() => () => { if (audio.current) { audio.current.close().catch(() => {}); audio.current = null } }, [])
  function toggleSound() {
    const next = !sound
    setSound(next)
    try { getStorage()?.setItem('ian-building-sound', next ? 'on' : 'off') } catch { /* Optional. */ }
  }
  const board = session.route.at(-1)
  const goal = session.puzzle.goal
  const solved = sameBoard(board, goal)
  const matched = matchCount(board, goal)
  const total = goal.filter(Boolean).length

  function settleSelection() { setSelected(null); setHint(null); setCompare(false); setNotice(''); setAuto(false); setRobotSolved(false) }
  function selectCard(nextCard, nextSide, nextMode = mode) {
    setFree(false); setEditing(false); setMode(nextMode); setCard(nextCard); setSide(nextSide)
    setSession(newSession(cardPuzzle(nextCard, nextSide, nextMode)))
    settleSelection()
  }
  function openWorkshop() { setFree(true); setEditing(true); settleSelection() }
  function startCustom() {
    if (!validGoal(design)) { setNotice(t('도형 한 개 이상과 빈칸 한 개 이상이 필요해요.', 'Add at least one shape and leave an empty slot.')); return }
    const puzzle = makePuzzle(design, 12, 19723 + token.current++)
    if (puzzle) { setSession(newSession(puzzle)); setEditing(false); settleSelection() }
  }
  const playSlide = useCallback((from, to, byRobot = false) => {
    const next = slide(session.route.at(-1), from, to)
    if (!next || solved) return
    const route = recordRoute(session.route, next)
    setSession({ ...session, route, history: [...session.history, session.route], last: { from, to, token: ++token.current } })
    setSelected(null); setHint(null); setCompare(false); setNotice('')
    if (!byRobot) setAuto(false)
    const complete = sameBoard(next, session.puzzle.goal)
    playFeedback(complete)
    if (complete) {
      setAuto(false); setRobotSolved(byRobot)
      if (!free && !progress[mode].includes(faceKey(card, side))) {
        const updated = { ...progress, [mode]: [...progress[mode], faceKey(card, side)] }
        setProgress(updated); saveProgress(getStorage(), updated)
      }
    }
  }, [session, solved, free, progress, mode, card, side, playFeedback])
  useEffect(() => {
    if (!auto || !free || editing || solved) return
    const next = hintMove(session.route)
    if (!next) return
    const id = gameClock.setTimeout(() => playSlide(next.from, next.to, true), 390)
    return () => gameClock.clearTimeout(id)
  }, [auto, free, editing, solved, session.route, playSlide])

  function choose(index) {
    if (solved || auto) return
    setHint(null); setCompare(false); setNotice('')
    if (selected !== null && destinations(board, selected).includes(index)) { playSlide(selected, index); return }
    if (!board[index]) { setNotice(t('먼저 옮길 블록을 눌러 보세요.', 'Tap a block first.')); return }
    if (selected === index) { setSelected(null); return }
    setSelected(index)
    if (!destinations(board, index).length) setNotice(t('옆 블록을 먼저 움직여 길을 만들어 보세요.', 'Move a nearby block to make room first.'))
  }
  function undo() {
    if (!session.history.length) return
    setSession({ ...session, route: session.history.at(-1), history: session.history.slice(0, -1), last: null })
    settleSelection()
  }
  function reset() { setSession(newSession(session.puzzle)); settleSelection() }
  function showHint() {
    const next = hintMove(session.route)
    if (next) {
      setAuto(false); setCompare(false); setSelected(next.from); setHint(next)
      setNotice(t('반짝이는 빈칸으로 옮겨요!', 'Slide into the glowing slot!'))
    }
  }
  function nextFace() {
    const next = faceKey(card, side) + 1
    if (next < FACE_COUNT) selectCard(Math.floor(next / 2), next % 2)
    else {
      const incomplete = Array.from({ length: FACE_COUNT }, (_, i) => i).find(i => !progress[mode].includes(i))
      if (incomplete !== undefined) selectCard(Math.floor(incomplete / 2), incomplete % 2)
      else selectCard(0, 0)
    }
    showCard()
  }
  function toggleRobot() { if (!auto) playFeedback(); setAuto(!auto); setSelected(null); setHint(null); setNotice('') }
  const allDone = progress[mode].length === FACE_COUNT

  return <main className="bbp-container">
    <div className="bbp-shell">
      <header className="bbp-banner">
        <div className="bbp-brand"><span className="bbp-brand-icon" aria-hidden="true"><i/><i/><i/></span><div><span className="bbp-kicker">IAN'S BUILDING CLUB</span><h1>{t('빌딩을 잘못 만들었잖아!', 'You Built It Wrong!')}</h1></div></div>
        <div className="bbp-medal"><span aria-hidden="true">🏅</span><div><strong>{free ? t('내 카드', 'My card') : `${progress[mode].length} / ${FACE_COUNT}`}</strong><small>{free ? t('창작 실험실', 'Creator lab') : t('완성한 카드 면', 'Sides completed')}</small></div></div>
      </header>
      <div className="bbp-modes" role="group" aria-label={t('난이도 선택', 'Difficulty')}>
        {MODES.map(value => <button type="button" key={value} aria-pressed={!free && mode === value} onClick={() => selectCard(card, side, value)}><span aria-hidden="true">{modeIcons[value]}</span>{labels[value]}</button>)}
        <button type="button" className="bbp-create-tab" aria-pressed={free} onClick={openWorkshop}><span aria-hidden="true">✏️</span>{t('내 카드', 'My card')}</button>
      </div>
      {editing ? <section className="bbp-studio" aria-label={t('내 카드 만들기', 'Create a card')}>
        <div className="bbp-studio-title"><span className="bbp-studio-tiny">CREATOR LAB</span><h2>{t('이안이 문제를 내요!', 'Ian makes the puzzle!')}</h2><p>{t('도형을 고른 뒤 칸을 눌러 내 빌딩을 만들어요. 로봇에게 문제를 내 볼까요?', 'Choose a shape, then tap a slot to build your own puzzle for the robot.')}</p></div>
        <div className="bbp-studio-board" role="group" aria-label={t('카드 디자인', 'Card design')}>
          {design.map((value, index) => <button type="button" key={index} data-design-index={index} data-shape={value} aria-label={`${Math.floor(index / SIZE) + 1}, ${index % SIZE + 1}, ${shapeName(value)}`} onClick={() => { setDesign(old => old.map((shape, i) => i === index ? brush : shape)); setNotice('') }}><Shape value={value}/>{!value && <span aria-hidden="true">+</span>}</button>)}
        </div>
        <div className="bbp-palette" role="group" aria-label={t('도형 고르기', 'Choose a shape')}>
          {[1, 2, 3, 0].map(value => <button type="button" key={value} aria-pressed={brush === value} onClick={() => setBrush(value)}>{value ? <Shape value={value}/> : <span aria-hidden="true">⌫</span>}<small>{value ? shapeName(value) : t('지우기', 'Erase')}</small></button>)}
        </div>
        <p className="bbp-studio-note" role="status">{notice || t('빈칸 하나 이상 남겨 두면 블록이 움직일 수 있어요.', 'Leave at least one empty slot so blocks can slide.')}</p>
        <div className="bbp-studio-actions"><button className="bbp-secondary" onClick={() => { setDesign(Array(16).fill(0)); setNotice('') }}>{t('새로 그리기', 'Clear card')}</button><button className="bbp-primary" onClick={startCustom}>🤖 {t('로봇에게 문제 내기', 'Challenge the robot')}</button></div>
      </section> : <>
        <section className="bbp-workbench">
          <div className="bbp-goal-card" data-testid="building-card">
            <div className="bbp-card-top"><span className="bbp-card-tag">{free ? 'MY CARD' : `CARD ${String(card + 1).padStart(2, '0')} / 24`}</span><span className="bbp-card-face">{free ? '★' : `${['A', 'B'][side]} · ${faceLabel(side)}`}</span></div>
            <div className="bbp-card-main"><Picture key={free ? 'custom' : `${card}-${side}`} board={goal}/><div className="bbp-card-copy"><h2>{t('이렇게 만들어 봐!', 'Build this!')}</h2><p>{t('도형과 빈칸까지 똑같이', 'Match shapes and empty slots')}</p><div className="bbp-card-buttons">
              {free ? <button className="bbp-secondary" onClick={openWorkshop}>✏️ {t('고치기', 'Edit')}</button> : <>
                <button onClick={() => selectCard(card, 0)} aria-pressed={side === 0}>{progress[mode].includes(faceKey(card, 0)) ? '✓' : 'A'} {faceLabel(0)}</button>
                <button onClick={() => selectCard(card, 1)} aria-pressed={side === 1}>{progress[mode].includes(faceKey(card, 1)) ? '✓' : 'B'} {faceLabel(1)}</button>
              </>}
            </div></div></div>
            <div className="bbp-card-base"><i/><i/><i/><i/></div>
          </div>
          <div className="bbp-work-area">
            <div className="bbp-board-title"><div><span className="bbp-eyebrow">SLIDE & BUILD</span><h2>{free ? t('내가 낸 퀴즈', 'My puzzle') : t('나의 빌딩', 'My building')}</h2></div><div className="bbp-match" aria-label={`${matched}/${total} ${t('도형 일치', 'shapes match')}`}><span aria-hidden="true">✦</span> {matched}/{total}</div></div>
            <div className="bbp-rail-labels" aria-hidden="true">{[1,2,3,4].map(i => <span key={i}>{i}</span>)}</div>
            <SlideBoard board={board} goal={goal} compare={compare} selected={selected} hint={hint} last={session.last} solved={solved} disabled={solved || auto} onChoose={choose} onSlide={playSlide}/>
            <div className="bbp-status" role="status" aria-live="polite">
              {solved ? <span className="bbp-win">🎉 {robotSolved ? t('로봇이 이안의 문제를 풀었어요!', 'The robot solved your puzzle!') : t('완성! 빌딩을 제대로 만들었어요!', 'You did it! Building complete!')}</span> : notice || (auto ? t('로봇이 한 칸씩 풀고 있어요…', 'The robot is solving one slide at a time…') : selected !== null ? t('빛나는 빈칸을 눌러 옮겨요.', 'Tap a glowing empty slot.') : t('블록을 누르고 빈칸을 누르거나, 끌어서 움직여요.', 'Tap a block, then an empty slot, or drag it.'))}
            </div>
            <div className="bbp-controls">
              <button type="button" onClick={undo} disabled={!session.history.length || auto || solved}><span aria-hidden="true">↶</span>{t('되돌리기', 'Undo')}</button>
              <button type="button" onClick={reset}><span aria-hidden="true">⟳</span>{t('다시', 'Restart')}</button>
              <button type="button" onClick={showHint} disabled={solved || auto}><span aria-hidden="true">💡</span>{t('힌트', 'Hint')}</button>
              {free ? <button type="button" className="bbp-robot" disabled={solved} onClick={toggleRobot}><span aria-hidden="true">{auto ? 'Ⅱ' : '🤖'}</span>{auto ? t('멈춤', 'Stop') : t('로봇 풀기', 'Robot solve')}</button> : <button type="button" className="bbp-compare" aria-pressed={compare} disabled={solved} onClick={() => { setCompare(!compare); setHint(null); setSelected(null); setNotice(compare ? '' : t('초록 테두리는 맞았어요! 주황 테두리를 살펴봐요.', 'Green matches! Look again at orange slots.')) }}><span aria-hidden="true">◉</span>{t('비교하기', 'Check')}</button>}
            </div>
            {solved && <div className="bbp-celebration" data-testid="building-success"><div className="bbp-win-stars" aria-hidden="true">✦ ★ ✦</div><strong>{!free && allDone ? t('24장 카드 모두 완성!', 'All 24 cards complete!') : t('정말 멋진 빌딩!', 'Amazing building!')}</strong><button className="bbp-primary" onClick={free ? openWorkshop : nextFace}>{free ? t('새 문제 만들기', 'Make another puzzle') : allDone ? t('다시 도전하기', 'Play again') : side === 0 ? t('뒤집어서 뒷면 풀기 →', 'Flip to the back →') : t('다음 카드 →', 'Next card →')}</button></div>}
          </div>
        </section>
        {!free && <CardDeck card={card} side={side} mode={mode} progress={progress} onSelect={selectCard}/>}
      </>}
      <footer className="bbp-footer"><span>♡ {t('이안의 아이디어로 만들었어요', 'Made from Ian’s idea')}</span><button type="button" className="bbp-sound" aria-pressed={sound} onClick={toggleSound}>{sound ? "🔊" : "🔇"} {sound ? t("소리 켜짐", "Sound on") : t("소리 꺼짐", "Sound off")}</button><span>{t('시간제한 없이 내 속도로!', 'No timer. Play at your pace!')}</span></footer>
    </div>
  </main>
}
