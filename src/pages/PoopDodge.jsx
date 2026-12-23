import { localize } from '../lib/locale.js'
import { gameClock } from '../lib/gameClock'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useGameScale } from '../hooks/useGameScale'
import { useTouchLock } from '../hooks/useTouchLock'
import './PoopDodge.css'

const POOP_GAME_W = 400
const POOP_GAME_H = 600

const PLAYER_SIZE = 8
const MOVE_SPEED = 4
const GAME_TICK = 30
const POOP_INTERVAL_INITIAL = 1200
const POOP_INTERVAL_MIN = 400
const SHIELD_INTERVAL = 5000
const SHIELD_DURATION = 3000
const STAR_INTERVAL = 4000
const STAR_SCORE = 5
const FALL_SPEED_INITIAL = 1.5
const FALL_SPEED_INCREMENT = 0.0005
const DIFFICULTY_INTERVAL_DECREMENT = 0.3

const ATMOSPHERE_STREAKS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: (i * 29 + 7) % 100,
  delay: -((i * 0.37) % 3.2),
  duration: 1.45 + (i % 5) * 0.18,
  height: 34 + (i % 4) * 14,
}))

const CITY_BUILDINGS = [
  { left: 0, width: 15, height: 92 },
  { left: 12, width: 13, height: 128 },
  { left: 22, width: 18, height: 76 },
  { left: 36, width: 11, height: 146 },
  { left: 45, width: 17, height: 108 },
  { left: 59, width: 13, height: 82 },
  { left: 70, width: 18, height: 136 },
  { left: 86, width: 14, height: 102 },
]

const POOP_SIZES = [
  { scale: 0.7, label: 'small' },
  { scale: 1.0, label: 'medium' },
  { scale: 1.3, label: 'large' },
  { scale: 1.7, label: 'xlarge' },
]

function createPoop(id) {
  const sizeIndex = Math.floor(Math.random() * POOP_SIZES.length)
  return {
    id,
    x: Math.random() * 88 + 2,
    y: -5,
    type: 'poop',
    size: POOP_SIZES[sizeIndex],
  }
}

function createShield(id) {
  return {
    id,
    x: Math.random() * 88 + 2,
    y: -5,
    type: 'shield',
    size: { scale: 1.0, label: 'medium' },
  }
}

function createStar(id) {
  return {
    id,
    x: Math.random() * 88 + 2,
    y: -5,
    type: 'star',
    size: { scale: 1.0, label: 'medium' },
  }
}

const FIREWORK_COLORS = ['#ff0', '#f0f', '#0ff', '#f90', '#0f0', '#f44', '#44f']

function createFireworkParticles(x, y) {
  const count = 12
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3
    const speed = 2 + Math.random() * 3
    return {
      id: `fw-${gameClock.now()}-${i}`,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)],
      life: 1.0,
    }
  })
}

function checkCollision(playerX, itemX, itemY) {
  const hitX = Math.abs(itemX - playerX) < PLAYER_SIZE
  const hitY = itemY > 85 && itemY < 96
  return hitX && hitY
}

function PoopDodge() {
  const [playerX, setPlayerX] = useState(50)
  const [items, setItems] = useState([])
  const [score, setScore] = useState(0)
  const [gameOver, setGameOver] = useState(false)
  const [started, setStarted] = useState(false)
  const [shieldActive, setShieldActive] = useState(false)
  const [shieldTimeLeft, setShieldTimeLeft] = useState(0)
  const [fireworks, setFireworks] = useState([])
  const [highScore, setHighScore] = useState(() => {
    try { return Number(localStorage.getItem('poopDodge_highScore')) || 0 } catch { return 0 }
  })

  const scale = useGameScale(POOP_GAME_W, POOP_GAME_H)
  const containerRef = useRef(null)
  useTouchLock(containerRef)

  const keysPressed = useRef(new Set())
  const gameTickRef = useRef(0)
  const fallSpeedRef = useRef(FALL_SPEED_INITIAL)
  const nextItemId = useRef(0)
  const simulationRef = useRef({ playerX: 50, items: [], score: 0, shieldUntil: 0, stopped: false })

  const startGame = useCallback(() => {
    gameClock.clearTimeouts()
    simulationRef.current = { playerX: 50, items: [], score: 0, shieldUntil: 0, stopped: false }
    setPlayerX(50)
    setItems([])
    setScore(0)
    setGameOver(false)
    setStarted(true)
    setShieldActive(false)
    setShieldTimeLeft(0)
    setFireworks([])
    keysPressed.current.clear()
    gameTickRef.current = 0
    fallSpeedRef.current = FALL_SPEED_INITIAL
    nextItemId.current = 0
  }, [])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        keysPressed.current.add(e.key)
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (!started || gameOver) {
          startGame()
        }
      }
    }

    const handleKeyUp = (e) => {
      keysPressed.current.delete(e.key)
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [started, gameOver, startGame])

  // touch controls: track touch X to move player
  const touchTargetRef = useRef(null)
  const gameAreaRef = useRef(null)

  useEffect(() => {
    if (!started || gameOver) return
    const area = gameAreaRef.current
    if (!area) return

    const handleTouchMove = (e) => {
      if (e.target.closest('button, a') || !e.isPrimary) return
      if (e.type === 'pointerdown') area.setPointerCapture(e.pointerId)
      e.preventDefault()
      const rect = area.getBoundingClientRect()
      const touchX = e.clientX
      const pct = ((touchX - rect.left) / rect.width) * 100
      touchTargetRef.current = Math.max(4, Math.min(96, pct))
    }
    const handleTouchEnd = () => { touchTargetRef.current = null }

    area.addEventListener('pointerdown', handleTouchMove)
    area.addEventListener('pointermove', handleTouchMove)
    area.addEventListener('pointerup', handleTouchEnd)
    area.addEventListener('pointercancel', handleTouchEnd)
    window.addEventListener('blur', handleTouchEnd)
    area.addEventListener('lostpointercapture', handleTouchEnd)
    return () => {
      window.removeEventListener('blur', handleTouchEnd)
      area.removeEventListener('lostpointercapture', handleTouchEnd)
      area.removeEventListener('pointerdown', handleTouchMove)
      area.removeEventListener('pointermove', handleTouchMove)
      area.removeEventListener('pointerup', handleTouchEnd)
      area.removeEventListener('pointercancel', handleTouchEnd)
    }
  }, [started, gameOver])

  // Movement, spawning, collision and score commit together, once per simulation step.
  useEffect(() => {
    if (!started || gameOver) return
    const interval = gameClock.setInterval(() => {
      const game = simulationRef.current
      if (game.stopped) return
      const now = gameClock.now()
      const tick = ++gameTickRef.current
      let x = game.playerX
      if (keysPressed.current.has('ArrowLeft')) x -= MOVE_SPEED
      if (keysPressed.current.has('ArrowRight')) x += MOVE_SPEED
      if (touchTargetRef.current !== null) {
        x += Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, touchTargetRef.current - x))
      }
      game.playerX = Math.max(4, Math.min(96, x))
      fallSpeedRef.current = FALL_SPEED_INITIAL + tick * FALL_SPEED_INCREMENT
      const spawnEvery = Math.max(POOP_INTERVAL_MIN, POOP_INTERVAL_INITIAL - tick * DIFFICULTY_INTERVAL_DECREMENT)
      if (tick % Math.round(spawnEvery / GAME_TICK) === 0) game.items.push(createPoop(nextItemId.current++))
      if (tick % Math.round(SHIELD_INTERVAL / GAME_TICK) === 0) game.items.push(createShield(nextItemId.current++))
      if (tick % Math.round(STAR_INTERVAL / GAME_TICK) === 0) game.items.push(createStar(nextItemId.current++))
      const particles = []
      game.items = game.items.map((item) => ({ ...item, y: item.y + fallSpeedRef.current })).filter((item) => {
        if (item.y > 105) {
          if (item.type === 'poop') game.score++
          return false
        }
        if (!checkCollision(game.playerX, item.x, item.y)) return true
        if (item.type === 'poop') {
          if (game.shieldUntil > now) { game.score += 3; return false }
          game.stopped = true
        } else if (item.type === 'shield') {
          game.shieldUntil = now + SHIELD_DURATION
          return false
        } else if (item.type === 'star') {
          game.score += STAR_SCORE
          particles.push(...createFireworkParticles(item.x, item.y))
          return false
        }
        return true
      })
      setPlayerX(game.playerX)
      setItems(game.items)
      setScore(game.score)
      setShieldActive(game.shieldUntil > now)
      setShieldTimeLeft(Math.max(0, game.shieldUntil - now))
      if (particles.length) setFireworks((previous) => [...previous, ...particles])
      if (game.stopped) setGameOver(true)
    }, GAME_TICK)
    return () => gameClock.clearInterval(interval)
  }, [started, gameOver])

  const hasFireworks = fireworks.length > 0

  // firework particle animation
  useEffect(() => {
    if (!hasFireworks) return

    const interval = gameClock.setInterval(() => {
      setFireworks((prev) => {
        const updated = prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx * 0.3,
            y: p.y + p.vy * 0.3,
            vy: p.vy + 0.08,
            life: p.life - 0.04,
          }))
          .filter((p) => p.life > 0)
        return updated
      })
    }, GAME_TICK)

    return () => gameClock.clearInterval(interval)
  }, [hasFireworks])

  useEffect(() => {
    if (!gameOver || score <= highScore) return

    const timeout = gameClock.setTimeout(() => {
      setHighScore(score)
      try { localStorage.setItem('poopDodge_highScore', String(score)) } catch { /* Optional record. */ }
    }, 0)

    return () => gameClock.clearTimeout(timeout)
  }, [gameOver, score, highScore])

  const shieldPercent = (shieldTimeLeft / SHIELD_DURATION) * 100
  const dangerLevel = Math.min(100, 18 + score * 2.6)
  const dangerLabel = score >= 25 ? localize('극한', 'Extreme') : score >= 12 ? localize('위험', 'High') : localize('경계', 'Alert')

  return (
    <div
      ref={containerRef}
      className={`poop-game-container ${started ? 'is-running' : ''} ${gameOver ? 'is-game-over' : ''} ${shieldActive ? 'is-shielded' : ''}`}
    >
      <div className="poop-page-heading">
        <Link to="/" className="poop-back-button" aria-label={localize("홈으로 돌아가기", "Go home")}>
          <span aria-hidden="true">‹</span> {localize('게임 선택', 'Games')}
        </Link>
        <div className="poop-page-status"><i /> {localize('기상 특보 발효 중', 'Weather alert')}</div>
      </div>

      <div className="poop-game-wrapper" style={{ width: POOP_GAME_W * scale, height: POOP_GAME_H * scale }}>
        <div ref={gameAreaRef} className="poop-game-area" style={{ width: POOP_GAME_W, height: POOP_GAME_H, '--game-scale': scale, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <div className="poop-atmosphere" aria-hidden="true">
          <div className="poop-lightning" />
          <div className="poop-moon"><span /></div>
          <div className="poop-cloud poop-cloud-one" />
          <div className="poop-cloud poop-cloud-two" />
          <div className="poop-rain">
            {ATMOSPHERE_STREAKS.map((streak) => (
              <i
                key={streak.id}
                style={{
                  left: `${streak.left}%`,
                  height: `${streak.height}px`,
                  animationDelay: `${streak.delay}s`,
                  animationDuration: `${streak.duration}s`,
                }}
              />
            ))}
          </div>
          <div className="poop-city">
            {CITY_BUILDINGS.map((building, index) => (
              <i
                key={index}
                style={{
                  left: `${building.left}%`,
                  width: `${building.width}%`,
                  height: `${building.height}px`,
                }}
              />
            ))}
          </div>
          <div className="poop-rooftop">
            <i className="poop-rooftop-vent" />
            <i className="poop-rooftop-antenna" />
          </div>
          <div className="poop-vignette" />
        </div>

        {/* HUD inside game area */}
        <div className="poop-hud">
          <div className="poop-hud-left">
            <span className="poop-hud-label">{localize('생존 점수', 'Score')}</span>
            <span className="poop-score">{String(score).padStart(3, '0')}</span>
          </div>
          <div className="poop-danger-meter" aria-label={localize(`위험도 ${Math.round(dangerLevel)}퍼센트`, `Danger ${Math.round(dangerLevel)}%`)}>
            <span className="poop-danger-title"><i /> {localize('위험도 ·', 'Danger ·')} {dangerLabel}</span>
            <span className="poop-danger-track"><i style={{ width: `${dangerLevel}%` }} /></span>
          </div>
          <div className="poop-hud-right">
            <span className="poop-hud-label">{localize('최고 기록', 'Best')}</span>
            <span className="poop-high-score">{String(highScore).padStart(3, '0')}</span>
          </div>
        </div>

        {/* shield timer bar inside game area */}
        {shieldActive && (
          <div className="poop-shield-bar">
            <span className="poop-shield-label">{localize('🛡️ 보호막', '🛡️ Shield')}</span>
            <div className="poop-shield-timer">
              <div
                className="poop-shield-timer-fill"
                style={{ width: `${shieldPercent}%` }}
              />
            </div>
            <span className="poop-shield-time">
              {(shieldTimeLeft / 1000).toFixed(1)}s
            </span>
          </div>
        )}

        {/* start screen */}
        {!started && !gameOver && (
          <div className="poop-start-screen">
            <div className="poop-start-content">
              <span className="poop-start-kicker"><i /> {localize('재난 생존 훈련 07', 'Survival drill 07')}</span>
              <div className="poop-start-emoji" aria-hidden="true">
                <span className="poop-start-halo" />
                <span className="poop-start-poop">💩</span>
              </div>
              <h2><small>OPERATION</small>{localize('똥 피하기', 'Poop Dodge')}</h2>
              <p className="poop-start-copy">{localize('도시의 마지막 옥상.', 'The last rooftop in town.')}<br />{localize('끝까지 살아남아 전설이 되어라!', 'Dodge for as long as you can!')}</p>
              <div className="poop-start-items">
                <span><b>🛡️</b><small>{localize('3초 무적', '3s shield')}</small></span>
                <span><b>⭐</b><small>{localize('보너스 +5', 'Bonus +5')}</small></span>
              </div>
              <button onClick={startGame}><span>{localize('생존 시작', 'Start')}</span><i aria-hidden="true">▶</i></button>
              <p className="poop-start-key"><kbd>ENTER</kbd> {localize('또는', 'or')} <kbd>SPACE</kbd></p>
            </div>
          </div>
        )}

        {/* player */}
        <div
          className={`poop-player ${shieldActive ? 'poop-player-shielded' : ''}`}
          style={{ left: `${playerX}%` }}
        >
          <span className="poop-player-trail" aria-hidden="true" />
          <span className="poop-player-shadow" aria-hidden="true" />
          <span className="poop-player-emoji">🏃‍♂️</span>
          {shieldActive && (
            <>
              <span className="poop-shield-bubble" aria-hidden="true" />
              <span className="poop-shield-effect">🛡️</span>
            </>
          )}
        </div>

        {/* falling items */}
        {items.map((item) => (
          <div
            key={item.id}
            className={`poop-falling-item poop-falling-${item.type} poop-size-${item.size.label} ${item.type === 'poop' && item.y > 70 ? 'is-critical' : ''}`}
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
              fontSize: `${32 * item.size.scale}px`,
            }}
          >
            <span className="poop-item-trail" aria-hidden="true" />
            <span className="poop-item-core">
              {item.type === 'poop' && '💩'}
              {item.type === 'shield' && '🛡️'}
              {item.type === 'star' && '⭐'}
            </span>
          </div>
        ))}

        {/* firework particles */}
        {fireworks.map((p) => (
          <div
            key={p.id}
            className="poop-firework-particle"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              backgroundColor: p.color,
              opacity: p.life,
              transform: `scale(${p.life})`,
            }}
          />
        ))}

        {/* game over overlay inside game area */}
        {gameOver && (
          <div className="poop-game-over-overlay">
            <div className="poop-game-over">
              <span className="poop-game-over-kicker">MISSION FAILED</span>
              <div className="poop-game-over-icon">💥</div>
              <h2>{localize('옥상이 무너졌다!', 'The roof collapsed!')}</h2>
              <p className="poop-final-label">{localize('최종 생존 점수', 'Final score')}</p>
              <p className="poop-final-score">{String(score).padStart(3, '0')}</p>
              {score >= highScore && score > 0 && (
                <p className="poop-new-record">{localize('★ 새로운 최고 기록 ★', '★ New record ★')}</p>
              )}
              <div className="overlay-btns">
                <button onClick={startGame}>{localize('다시 도전', 'Try again')} <span>↻</span></button>
                <Link to="/" className="overlay-btn-home">{localize('작전 종료', 'Exit')}</Link>
              </div>
              <p className="poop-start-key"><kbd>ENTER</kbd> {localize('또는', 'or')} <kbd>SPACE</kbd></p>
            </div>
          </div>
        )}
        </div>
      </div>

      <div className="poop-instructions">
        <span><kbd>←</kbd><kbd>→</kbd> {localize('방향키', 'Arrow keys')}</span>
        <i />
        <span>{localize('화면을 밀어 이동', 'Swipe to move')}</span>
        <strong>{localize('떨어지는 똥을 피하세요!', 'Dodge the falling poop!')}</strong>
      </div>
    </div>
  )
}

export default PoopDodge
