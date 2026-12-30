import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import SoundButton from '../components/SoundButton'
import { useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { keyOf } from '../lib/keys'
import { gameClock } from '../lib/gameClock'
import { language, localize } from '../lib/locale.js'
import { createNeonAudio } from '../lib/neonAudio'
import { createNeonStage } from '../lib/neonStage'
import { NEON } from '../lib/neonTubes'
import { SHOPS, STAR_TOTAL, createRound, firstDark, guess, readStars, signText, starsFor } from '../lib/neonWords'
import './WordPuzzle.css'

const read = (key) => { try { return localStorage.getItem(key) } catch { return null } }
const parse = (raw) => ({ stars: readStars(raw, read('wp-cleared'), read('wp-stars')) })
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

function speak(word) {
  const line = new SpeechSynthesisUtterance(word)
  line.lang = 'en-US'; line.rate = 0.8
  window.speechSynthesis.cancel(); window.speechSynthesis.speak(line)
}

function Stars({ count }) {
  return (
    <span className="wp-stars" role="img" aria-label={localize(`별 ${count}개`, `${count} of 3 stars`)}>
      {[1, 2, 3].map((n) => <svg key={n} viewBox="0 0 24 24" className={n <= count ? 'is-lit' : ''} aria-hidden="true"><path d="m12 2.8 2.8 6 6.5.8-4.8 4.5 1.3 6.5L12 17.4l-5.8 3.2 1.3-6.5L2.7 9.6l6.5-.8z" /></svg>)}
    </span>
  )
}

function Fuses({ left, max }) {
  return (
    <span className="wp-fuses" role="img" aria-label={localize(`퓨즈 ${left}개 남음`, `${left} of ${max} fuses left`)}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 18 40" className={i < left ? '' : 'is-blown'} aria-hidden="true">
          <rect x="3" y="7" width="12" height="26" className="wp-fuse-glass" />
          <path d={i < left ? 'M9 8v24' : 'M9 8v7l-2 2M9 32v-7l2-2'} className="wp-fuse-wire" />
          <rect x="2" y="1" width="14" height="9" className="wp-fuse-cap" /><rect x="2" y="30" width="14" height="9" className="wp-fuse-cap" />
        </svg>
      ))}
    </span>
  )
}

/** 거리 지도: 그림은 캔버스가, 넘기기와 누르기는 브라우저의 가로 스크롤과 단추가 맡는다. */
function Street({ stars, layout, focusShop, scrollerRef, onScroll, onPick }) {
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || !layout) return
    scroller.scrollLeft = layout.lead + layout.pitch * (focusShop + 0.5) - scroller.clientWidth / 2
    onScroll(scroller.scrollLeft)
  }, [focusShop, layout, onScroll, scrollerRef])
  if (!layout) return null
  return (
    <div ref={scrollerRef} className="wp-street" onScroll={(event) => onScroll(event.currentTarget.scrollLeft)} onWheel={(event) => { if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) event.currentTarget.scrollLeft += event.deltaY }}>
      <ol style={{ paddingInline: layout.lead, paddingTop: layout.top }}>
        {SHOPS.map((shop, i) => (
          <li key={shop.word} style={{ width: layout.pitch }}>
            <button onClick={() => onPick(i)} style={{ height: layout.height + 46 }} aria-label={stars[i] ? localize(`${i + 1}번 ${shop.name}, ${shop.word}, 별 ${stars[i]}개`, `${i + 1}. ${shop.name}, ${shop.word}, ${stars[i]} stars`) : localize(`${i + 1}번 가게, 간판이 꺼져 있음`, `Shop ${i + 1}, sign is dark`)}>
              <span className="wp-plate"><b>{i + 1}</b>{stars[i] > 0 && <Stars count={stars[i]} />}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Result({ round, stars, isLast, onNext, onRetry }) {
  const ref = useRef(null), shop = SHOPS[round.index], won = round.status === 'won'
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return (
    <section ref={ref} tabIndex={-1} className="wp-result" role="dialog" aria-labelledby="wp-result-title">
      <p className="wp-verdict">{won ? localize(`${shop.name}에 불이 켜졌어요`, `The ${shop.name} is open again`) : localize('퓨즈가 다 나가서 정전이에요', 'Every fuse blew. Lights out!')}</p>
      <h2 id="wp-result-title" style={{ '--tone': NEON[shop.color] }}>{shop.word.toUpperCase()}{language === 'ko' && <span>{shop.meaning}</span>}</h2>
      {won && <Stars count={stars} />}
      <div className="wp-actions">
        {won
          ? <button className="wp-switch is-main" onClick={onNext}>{isLast ? localize('거리 보기', 'See the street') : localize('다음 가게', 'Next shop')}</button>
          : <button className="wp-switch is-main" onClick={onRetry}>{localize('다시 고치기', 'Try again')}</button>}
        {canSpeak && <button className="wp-switch" onClick={() => speak(shop.word)}>{localize('소리 내어 듣기', 'Hear it')}</button>}
      </div>
    </section>
  )
}

export default function WordPuzzle() {
  const [phase, setPhase] = useState('menu')
  const [round, setRound] = useState(() => createRound(0))
  const [street, setStreet] = useState(null)
  const [place, setPlace] = useState(null)
  const containerRef = useRef(null), panelRef = useRef(null), scrollerRef = useRef(null), roundRef = useRef(round), phaseRef = useRef('menu')
  useTouchLock(containerRef)

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-neon-v1', parse, createStage: createNeonStage, createAudio: createNeonAudio,
    onEvent(event) {
      if (event.type === 'rain') play('rain')
      // 글꼴이 늦게 와서 다시 구울 때도 이 사건이 온다. 자리가 그대로면 넘겨 보던 곳을 지킨다.
      if (event.type === 'street') setStreet((old) => (old && old.pitch === event.pitch && old.top === event.top ? old : event))
    },
  })
  const { stars } = save
  const dark = firstDark(stars), total = stars.reduce((sum, value) => sum + value, 0), fixed = stars.filter(Boolean).length
  const known = useMemo(() => signText(round), [round])

  useEffect(() => { stageRef.current.setStars(stars) }, [stageRef, stars])
  useEffect(() => () => { if (canSpeak) window.speechSynthesis.cancel() }, [])

  const enter = useCallback((nextPhase) => { phaseRef.current = nextPhase; setPhase(nextPhase) }, [])
  const open = useCallback((index) => {
    gameClock.clearTimeouts(); unlock()
    roundRef.current = createRound(index); setRound(roundRef.current)
    stageRef.current.openShop(index); play('switch')
    enter('playing')
  }, [enter, play, stageRef, unlock])
  const toStreet = useCallback(() => {
    gameClock.clearTimeouts()
    setPlace(roundRef.current.index)
    stageRef.current.showStreet(); enter('menu')
  }, [enter, stageRef])
  const next = useCallback(() => { if (roundRef.current.index + 1 < SHOPS.length) open(roundRef.current.index + 1); else toStreet() }, [open, toStreet])

  const press = useCallback((letter) => {
    if (phaseRef.current !== 'playing' || gameClock.isPaused()) return
    unlock()
    const { round: after, event } = guess(roundRef.current, letter), stage = stageRef.current
    if (!event) return
    roundRef.current = after; setRound(after)
    if (event.slots) stage.light(event.slots)
    if (event.type === 'lit') { play('light', { found: after.found.length }); return }
    if (event.type === 'blown') { play('blown'); stage.blow(); navigator.vibrate?.(40); return }
    if (event.type === 'won') {
      const earned = starsFor(after.fuses, after.max)
      keep({ stars: saveRef.current.stars.map((value, i) => (i === after.index ? Math.max(value, earned) : value)) })
      play('light', { found: after.found.length }); play('won'); stage.win()
    } else { play('lost'); stage.blow(); stage.lose(); navigator.vibrate?.(120) }
    enter('ending')
    gameClock.setTimeout(() => enter(event.type), event.type === 'won' ? 1500 : 900)
  }, [enter, keep, play, saveRef, stageRef, unlock])

  // 조작판이 덮지 않는 자리를 무대에 알려 가게가 늘 다 보이게 한다.
  const playing = phase !== 'menu'
  useLayoutEffect(() => {
    if (!playing) return
    const measure = () => {
      const host = hostRef.current.getBoundingClientRect(), panel = panelRef.current.getBoundingClientRect()
      const aside = panel.height > host.height * 0.9
      stageRef.current.setView(aside ? { x: 0, y: 0, w: panel.left - host.left, h: host.height } : { x: 0, y: 0, w: host.width, h: panel.top - host.top })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(panelRef.current); observer.observe(hostRef.current); measure()
    return () => observer.disconnect()
  }, [hostRef, playing, stageRef])

  const slide = useCallback((direction) => { scrollerRef.current?.scrollBy({ left: direction * (street?.pitch ?? 200) * 2, behavior: 'smooth' }) }, [street])
  useEffect(() => {
    const onKey = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (phaseRef.current === 'menu') {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); slide(event.key === 'ArrowLeft' ? -1 : 1) }
      } else if (/^[a-z]$/.test(keyOf(event))) { event.preventDefault(); if (!event.repeat) press(keyOf(event)) } else if (event.key === 'Enter' && !event.repeat) {
        if (phaseRef.current === 'won') next()
        if (phaseRef.current === 'lost') open(roundRef.current.index)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, open, press, slide])
  const onScroll = useCallback((x) => stageRef.current?.scrollTo(x), [stageRef])

  const shop = SHOPS[round.index]
  return (
    <div ref={containerRef} className="wp-container" data-phase={phase}>
      <div ref={hostRef} className="wp-scene"><canvas ref={canvasRef} className="wp-canvas" aria-hidden="true" /></div>

      {!playing && (
        <>
          <Street stars={stars} layout={street} focusShop={place ?? Math.max(0, dark)} scrollerRef={scrollerRef} onScroll={onScroll} onPick={open} />
          <header className="wp-title">
            <h1>{localize('워드 퍼즐', 'Word Puzzle')}</h1>
            <p>{dark < 0 ? localize('서른 곳 모두 켜졌어요! 거리가 환해졌어요.', 'All thirty signs are glowing. The street is alive again!') : localize('꺼진 간판의 영어 단어를 맞혀 거리에 불을 켜요', 'Spell the word on each dark sign to light the street')}</p>
            <div className="wp-actions">
              <button className="wp-switch is-main" onClick={() => open(Math.max(0, dark))}>{localize('게임 시작', 'Start')}</button>
              <SoundButton className="wp-switch wp-icon" muted={save.muted} onToggle={toggleSound} />
              <span className="wp-total">{localize(`켠 간판 ${fixed}/${SHOPS.length}`, `${fixed}/${SHOPS.length} signs lit`)}<br />{localize(`별 ${total}/${STAR_TOTAL}`, `${total}/${STAR_TOTAL} stars`)}</span>
            </div>
          </header>
          <button className="wp-switch wp-icon wp-slide is-left" onClick={() => slide(-1)} aria-label={localize('앞쪽 가게 보기', 'Earlier shops')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg></button>
          <button className="wp-switch wp-icon wp-slide is-right" onClick={() => slide(1)} aria-label={localize('뒤쪽 가게 보기', 'Later shops')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
        </>
      )}

      {playing && (
        <>
          <button className="wp-switch wp-icon wp-exit" onClick={toStreet} aria-label={localize('거리로 돌아가기', 'Back to the street')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20V9h6v11M9 20V4h6v16M15 20v-8h6v8M1 20h22" /></svg></button>
          <SoundButton className="wp-switch wp-icon wp-sound" muted={save.muted} onToggle={toggleSound} />
          <p className="wp-sr" role="status">{localize('간판', 'Sign')}: {known}</p>
          <div ref={panelRef} className="wp-panel">
            {(phase === 'playing' || phase === 'ending') && (
              <>
                <div className="wp-brief">
                  <p><b>{round.index + 1}</b>{shop.hint}</p>
                  <Fuses left={round.fuses} max={round.max} />
                </div>
                <div className="wp-keyboard" role="group" aria-label={localize('글자 스위치', 'Letter switches')}>
                  {LETTERS.map((letter) => {
                    const lower = letter.toLowerCase(), state = round.found.includes(lower) ? 'is-on' : round.wrong.includes(lower) ? 'is-dead' : ''
                    return <button key={letter} className={`wp-key ${state}`} style={state === 'is-on' ? { '--tone': NEON[shop.color] } : undefined} disabled={Boolean(state) || phase !== 'playing'} onClick={() => press(letter)}>{letter}</button>
                  })}
                  <span className="wp-maker" aria-hidden="true">{localize('번쩍 전기', 'ZAP CO.')}</span>
                </div>
              </>
            )}
            {(phase === 'won' || phase === 'lost') && <Result round={round} stars={starsFor(round.fuses, round.max)} isLast={round.index === SHOPS.length - 1} onNext={next} onRetry={() => open(round.index)} />}
          </div>
        </>
      )}
    </div>
  )
}
