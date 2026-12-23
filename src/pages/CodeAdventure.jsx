import { localize } from '../lib/locale.js'
import { gameClock } from '../lib/gameClock'
import { useState, useCallback, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useGameScale } from '../hooks/useGameScale'
import { useTouchLock } from '../hooks/useTouchLock'
import './CodeAdventure.css'

const GAME_W = 400
const GAME_H = 650

const DIR = {
  up: { dx: 0, dy: -1, emoji: '⬆️', label: localize('위', "Up") },
  down: { dx: 0, dy: 1, emoji: '⬇️', label: localize('아래', "Down") },
  left: { dx: -1, dy: 0, emoji: '⬅️', label: localize('왼쪽', "Left") },
  right: { dx: 1, dy: 0, emoji: '➡️', label: localize('오른쪽', "Right") },
}

const CELL_EMPTY = 0
const CELL_WALL = 1
const CELL_STAR = 2
const CELL_GEM = 3

const LEVELS = [
  // === 1~5: 튜토리얼 (3x3, 4x4) ===
  {
    name: localize('한 칸 이동', "One step"),
    hint: localize('오른쪽 버튼을 한 번 눌러보세요!', "Tap right once!"),
    cols: 3, rows: 3,
    start: { x: 0, y: 1 },
    grid: [
      [0, 0, 0],
      [0, 2, 0],
      [0, 0, 0],
    ],
    maxCommands: 2,
  },
  {
    name: localize('두 칸 이동', "Two steps"),
    hint: localize('오른쪽으로 두 번!', "Go right twice!"),
    cols: 3, rows: 3,
    start: { x: 0, y: 1 },
    grid: [
      [0, 0, 0],
      [0, 0, 2],
      [0, 0, 0],
    ],
    maxCommands: 3,
  },
  {
    name: localize('위로 가자', "Head up"),
    hint: localize('위쪽 버튼을 눌러보세요!', "Tap up!"),
    cols: 3, rows: 3,
    start: { x: 1, y: 2 },
    grid: [
      [0, 2, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    maxCommands: 3,
  },
  {
    name: localize('꺾어 가기', "Turn"),
    hint: localize('오른쪽으로 간 다음 위로!', "Go right, then up!"),
    cols: 3, rows: 3,
    start: { x: 0, y: 2 },
    grid: [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 2],
    ],
    maxCommands: 4,
  },
  {
    name: localize('ㄱ자 길', "Corner path"),
    hint: localize('위로 간 다음 오른쪽으로!', "Go up, then right!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 3 },
    grid: [
      [0, 0, 0, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    maxCommands: 7,
  },
  // === 6~10: 벽 등장 (4x4) ===
  {
    name: localize('첫 번째 벽', "First wall"),
    hint: localize('벽을 피해서 가세요!', "Avoid the wall!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 1 },
    grid: [
      [0, 0, 0, 0],
      [0, 0, 1, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    maxCommands: 6,
  },
  {
    name: localize('벽 돌아가기', "Detour"),
    hint: localize('벽 아래로 돌아가세요!', "Go under the wall!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 0, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 2],
    ],
    maxCommands: 8,
  },
  {
    name: localize('좁은 통로', "Narrow path"),
    hint: localize('벽 사이로 지나가세요!', "Go between the walls!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 0, 0],
      [1, 1, 0, 1],
      [0, 0, 0, 0],
      [2, 0, 0, 0],
    ],
    maxCommands: 8,
  },
  {
    name: localize('지그재그', "Zigzag"),
    hint: localize('벽 사이를 지그재그로!', "Weave through the walls!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 0, 0],
      [1, 1, 1, 0],
      [0, 0, 0, 0],
      [0, 1, 1, 2],
    ],
    maxCommands: 8,
  },
  {
    name: localize('ㄴ자 미로', "L-shaped maze"),
    hint: localize('벽을 따라 길을 찾으세요!', "Follow the wall!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 0 },
    grid: [
      [0, 1, 0, 0],
      [0, 1, 0, 1],
      [0, 0, 0, 1],
      [0, 0, 0, 2],
    ],
    maxCommands: 8,
  },
  // === 11~15: 보석 등장 (4x4, 5x5) ===
  {
    name: localize('첫 보석', "First gem"),
    hint: localize('보석을 모으고 별로 가세요!', "Get the gem, then reach the star!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 1 },
    grid: [
      [0, 0, 0, 0],
      [0, 0, 3, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    maxCommands: 5,
  },
  {
    name: localize('보석 두 개', "Two gems"),
    hint: localize('보석을 다 모아보세요!', "Collect both gems!"),
    cols: 4, rows: 4,
    start: { x: 0, y: 3 },
    grid: [
      [0, 0, 0, 2],
      [0, 0, 0, 0],
      [0, 3, 0, 0],
      [0, 0, 0, 3],
    ],
    maxCommands: 10,
  },
  {
    name: localize('보석과 벽', "Gems and walls"),
    hint: localize('벽을 피하면서 보석을 모으세요!', "Avoid walls and collect gems!"),
    cols: 5, rows: 5,
    start: { x: 0, y: 2 },
    grid: [
      [0, 0, 0, 0, 0],
      [0, 0, 1, 0, 0],
      [0, 0, 1, 0, 2],
      [0, 3, 0, 0, 0],
      [0, 0, 0, 0, 0],
    ],
    maxCommands: 10,
  },
  {
    name: localize('보석 사냥꾼', "Gem hunter"),
    hint: localize('보석을 모으고 별까지!', "Grab the gems, then the star!"),
    cols: 5, rows: 5,
    start: { x: 0, y: 4 },
    grid: [
      [0, 0, 0, 0, 2],
      [0, 1, 0, 1, 0],
      [0, 0, 3, 0, 0],
      [0, 1, 0, 1, 0],
      [0, 0, 0, 0, 0],
    ],
    maxCommands: 10,
  },
  {
    name: localize('보석 삼총사', "Three gems"),
    hint: localize('보석 세 개를 다 모으세요!', "Collect all three gems!"),
    cols: 5, rows: 5,
    start: { x: 2, y: 4 },
    grid: [
      [0, 0, 2, 0, 0],
      [0, 3, 0, 3, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 3, 0, 0],
      [0, 0, 0, 0, 0],
    ],
    maxCommands: 12,
  },
  // === 16~20: 5x5 미로 ===
  {
    name: localize('방향 전환', "Change direction"),
    hint: localize('여러 방향을 써보세요!', "Try different directions!"),
    cols: 5, rows: 5,
    start: { x: 0, y: 4 },
    grid: [
      [0, 0, 0, 0, 0],
      [0, 0, 2, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
    ],
    maxCommands: 6,
  },
  {
    name: localize('벽 미로', "Wall maze"),
    hint: localize('벽을 피해서 별까지!', "Avoid walls and reach the star!"),
    cols: 5, rows: 5,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 1, 0, 0],
      [1, 0, 1, 0, 0],
      [0, 0, 0, 0, 1],
      [0, 1, 1, 0, 0],
      [0, 0, 0, 0, 2],
    ],
    maxCommands: 10,
  },
  {
    name: localize('S자 길', "S path"),
    hint: localize('구불구불 길을 따라가세요!', "Follow the winding path!"),
    cols: 5, rows: 5,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 0, 0, 0],
      [1, 1, 1, 1, 0],
      [0, 0, 0, 0, 0],
      [0, 1, 1, 1, 1],
      [0, 0, 0, 0, 2],
    ],
    maxCommands: 12,
  },
  {
    name: localize('미로 탈출', "Escape"),
    hint: localize('출구를 찾으세요!', "Find the exit!"),
    cols: 5, rows: 5,
    start: { x: 0, y: 0 },
    grid: [
      [0, 1, 0, 0, 0],
      [0, 0, 0, 1, 0],
      [1, 1, 0, 1, 0],
      [0, 0, 0, 0, 0],
      [0, 1, 1, 0, 2],
    ],
    maxCommands: 10,
  },
  {
    name: localize('보석 미로', "Gem maze"),
    hint: localize('보석도 모으면서 가세요!', "Get gems along the way!"),
    cols: 5, rows: 5,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 1, 0, 0],
      [0, 0, 1, 3, 0],
      [3, 0, 0, 0, 0],
      [0, 1, 1, 0, 1],
      [0, 0, 0, 0, 2],
    ],
    maxCommands: 12,
  },
  // === 21~25: 6x6 고급 ===
  {
    name: localize('ㄹ자 길', "Winding path"),
    hint: localize('구불구불 길을 따라가세요!', "Follow the winding path!"),
    cols: 6, rows: 6,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 0],
      [0, 0, 0, 0, 0, 0],
      [0, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 2],
    ],
    maxCommands: 14,
  },
  {
    name: localize('보석 대탐험', "Gem quest"),
    hint: localize('보석도 모으면서 가세요!', "Get gems along the way!"),
    cols: 6, rows: 6,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 1, 0, 0, 0],
      [0, 0, 1, 0, 1, 0],
      [0, 3, 0, 0, 1, 0],
      [1, 1, 0, 1, 0, 0],
      [0, 0, 0, 1, 3, 0],
      [0, 1, 0, 0, 0, 2],
    ],
    maxCommands: 14,
  },
  {
    name: localize('이중 미로', "Double maze"),
    hint: localize('길이 두 갈래! 잘 골라가세요!', "Two paths! Choose wisely!"),
    cols: 6, rows: 6,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 0, 1, 0, 0],
      [1, 1, 0, 1, 0, 1],
      [0, 0, 0, 0, 0, 0],
      [0, 1, 0, 1, 1, 0],
      [0, 1, 0, 0, 0, 0],
      [0, 0, 0, 1, 0, 2],
    ],
    maxCommands: 14,
  },
  {
    name: localize('보석 회전', "Gem spiral"),
    hint: localize('가운데 보석을 모아가세요!', "Get the center gem!"),
    cols: 6, rows: 6,
    start: { x: 0, y: 5 },
    grid: [
      [0, 0, 0, 0, 0, 2],
      [0, 1, 1, 1, 0, 0],
      [0, 1, 3, 0, 0, 1],
      [0, 0, 0, 3, 1, 0],
      [1, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 0],
    ],
    maxCommands: 16,
  },
  {
    name: localize('보석 고수', "Gem expert"),
    hint: localize('보석을 전부 모아보세요!', "Collect every gem!"),
    cols: 6, rows: 6,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 0, 1, 3, 0],
      [0, 1, 0, 0, 0, 0],
      [0, 1, 3, 1, 1, 0],
      [0, 0, 0, 0, 0, 0],
      [1, 1, 0, 1, 0, 1],
      [3, 0, 0, 0, 0, 2],
    ],
    maxCommands: 16,
  },
  // === 26~30: 7x7 최상급 ===
  {
    name: localize('대미로', "Grand maze"),
    hint: localize('끝까지 길을 찾아보세요!', "Find your way to the end!"),
    cols: 7, rows: 7,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 1, 0, 0, 0, 0],
      [1, 0, 1, 0, 1, 1, 0],
      [0, 0, 0, 0, 0, 1, 0],
      [0, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 0, 1, 0],
      [1, 1, 0, 0, 0, 1, 0],
      [0, 0, 0, 1, 0, 0, 2],
    ],
    maxCommands: 16,
  },
  {
    name: localize('보석 대미로', "Grand gem maze"),
    hint: localize('보석도 챙기면서 탈출!', "Escape with the gems!"),
    cols: 7, rows: 7,
    start: { x: 0, y: 0 },
    grid: [
      [0, 0, 1, 0, 0, 0, 0],
      [1, 0, 1, 0, 1, 1, 0],
      [0, 0, 0, 0, 0, 1, 0],
      [0, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 0, 1, 3],
      [1, 1, 0, 0, 0, 1, 0],
      [0, 0, 0, 1, 0, 0, 2],
    ],
    maxCommands: 18,
  },
  {
    name: localize('미로의 왕', "Maze master"),
    hint: localize('가장 긴 미로에 도전!', "Try the longest maze!"),
    cols: 7, rows: 7,
    start: { x: 0, y: 6 },
    grid: [
      [0, 0, 0, 0, 0, 0, 2],
      [0, 1, 1, 1, 1, 0, 1],
      [0, 0, 0, 0, 0, 0, 0],
      [1, 0, 1, 1, 1, 1, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 1, 1, 1, 1, 0, 1],
      [0, 0, 0, 0, 0, 0, 0],
    ],
    maxCommands: 20,
  },
  {
    name: localize('보석 왕', "Gem king"),
    hint: localize('보석을 다 모으고 별로!', "Get every gem, then the star!"),
    cols: 7, rows: 7,
    start: { x: 3, y: 3 },
    grid: [
      [0, 0, 0, 1, 0, 0, 0],
      [0, 3, 0, 1, 0, 3, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [1, 1, 0, 0, 0, 1, 1],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 3, 0, 1, 0, 3, 0],
      [0, 0, 0, 1, 0, 0, 2],
    ],
    maxCommands: 20,
  },
  {
    name: localize('코딩 마스터', "Coding master"),
    hint: localize('최종 레벨! 모든 보석과 별!', "Final level! Get every gem and the star!"),
    cols: 7, rows: 7,
    start: { x: 0, y: 6 },
    grid: [
      [3, 0, 1, 0, 0, 3, 2],
      [0, 0, 1, 0, 1, 0, 0],
      [0, 1, 0, 0, 1, 0, 1],
      [0, 1, 0, 1, 0, 0, 0],
      [0, 0, 0, 1, 0, 1, 0],
      [1, 0, 1, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 3, 0],
    ],
    maxCommands: 22,
  },
]

function getGemCount(grid) {
  let count = 0
  for (const row of grid) {
    for (const cell of row) {
      if (cell === CELL_GEM) count++
    }
  }
  return count
}

function calculateStars(gemCount, gemsCollected, commandCount, maxCommands) {
  if (gemCount > 0 && gemsCollected >= gemCount) return 3
  if (commandCount <= Math.ceil(maxCommands * 0.6)) return 2
  return 1
}

function CodeAdventure() {
  const scale = useGameScale(GAME_W, GAME_H)
  const containerRef = useRef(null)
  useTouchLock(containerRef)

  const [gameState, setGameState] = useState('menu')
  const [levelIdx, setLevelIdx] = useState(0)
  const [commands, setCommands] = useState([])
  const [playerPos, setPlayerPos] = useState(() => ({ ...LEVELS[0].start }))
  const [executing, setExecuting] = useState(false)
  const [execStep, setExecStep] = useState(-1)
  const [collectedGems, setCollectedGems] = useState(new Set())
  const [result, setResult] = useState(null)
  const [earnedStars, setEarnedStars] = useState(0)
  const [totalStars, setTotalStars] = useState(0)
  const [shakeCell, setShakeCell] = useState(null)
  const [clearedLevels, setClearedLevels] = useState(() => {
    try {
      const saved = localStorage.getItem('code-adventure-cleared')
      return saved ? new Set(JSON.parse(saved)) : new Set()
    } catch {
      return new Set()
    }
  })

  const execTimerRef = useRef(null)
  const playerPosRef = useRef({ x: 0, y: 0 })
  const collectedGemsRef = useRef(new Set())
  const level = LEVELS[levelIdx]

  useEffect(() => {
    playerPosRef.current = playerPos
  }, [playerPos])

  useEffect(() => {
    collectedGemsRef.current = collectedGems
  }, [collectedGems])

  const resetLevel = useCallback((idx) => {
    gameClock.clearTimeout(execTimerRef.current)
    setLevelIdx(idx)
    setCommands([])
    setPlayerPos({ ...LEVELS[idx].start })
    playerPosRef.current = { ...LEVELS[idx].start }
    collectedGemsRef.current = new Set()
    setExecuting(false)
    setExecStep(-1)
    setCollectedGems(new Set())
    setResult(null)
    setShakeCell(null)
    setEarnedStars(0)
  }, [])

  const startGame = useCallback(() => {
    setGameState('playing')
    resetLevel(0)
    setTotalStars(0)
  }, [resetLevel])

  const startFromLevel = useCallback((idx) => {
    setGameState('playing')
    resetLevel(idx)
    setTotalStars(0)
  }, [resetLevel])

  const addCommand = useCallback((dir) => {
    if (executing || result) return
    setCommands(prev => {
      if (prev.length >= level.maxCommands) return prev
      return [...prev, dir]
    })
  }, [executing, result, level])

  const removeLastCommand = useCallback(() => {
    if (executing || result) return
    setCommands(prev => prev.slice(0, -1))
  }, [executing, result])

  const clearCommands = useCallback(() => {
    if (executing) return
    setCommands([])
    setPlayerPos({ ...level.start })
    setCollectedGems(new Set())
    setResult(null)
    setShakeCell(null)
    setEarnedStars(0)
  }, [executing, level])

  const executeCommands = useCallback(() => {
    if (commands.length === 0 || executing) return
    setExecuting(true)
    setExecStep(0)
    setPlayerPos({ ...level.start })
    setCollectedGems(new Set())
    setResult(null)
    setShakeCell(null)
    setEarnedStars(0)
  }, [commands, executing, level])

  useEffect(() => {
    if (!executing || execStep < 0) return

    execTimerRef.current = gameClock.setTimeout(() => {
      const dir = DIR[commands[execStep]]
      const prev = playerPosRef.current
      const nx = prev.x + dir.dx
      const ny = prev.y + dir.dy

      if (nx < 0 || nx >= level.cols || ny < 0 || ny >= level.rows) {
        setExecuting(false)
        setResult('crash')
        setShakeCell({ x: prev.x, y: prev.y })
        return
      }

      if (level.grid[ny][nx] === CELL_WALL) {
        setExecuting(false)
        setResult('crash')
        setShakeCell({ x: nx, y: ny })
        return
      }

      const newPos = { x: nx, y: ny }
      setPlayerPos(newPos)

      if (level.grid[ny][nx] === CELL_GEM) {
        const gemKey = `${nx},${ny}`
        setCollectedGems(prev2 => {
          const next = new Set(prev2)
          next.add(gemKey)
          return next
        })
      }

      if (level.grid[ny][nx] === CELL_STAR) {
        setExecuting(false)
        setResult('success')

        const gemCount = getGemCount(level.grid)
        const gemsCollected = collectedGemsRef.current.size
        const stars = calculateStars(gemCount, gemsCollected, commands.length, level.maxCommands)
        setEarnedStars(stars)
        setTotalStars(t => t + stars)

        setClearedLevels(prev2 => {
          const next = new Set(prev2)
          next.add(levelIdx)
          try {
            localStorage.setItem('code-adventure-cleared', JSON.stringify([...next]))
          } catch { /* noop */ }
          return next
        })
        return
      }

      if (execStep + 1 >= commands.length) {
        setExecuting(false)
        setResult('fail')
      } else {
        setExecStep(s => s + 1)
      }
    }, 400)

    return () => gameClock.clearTimeout(execTimerRef.current)
  }, [executing, execStep, commands, level, levelIdx])

  const nextLevel = useCallback(() => {
    if (levelIdx < LEVELS.length - 1) {
      resetLevel(levelIdx + 1)
    } else {
      setGameState('complete')
    }
  }, [levelIdx, resetLevel])

  useEffect(() => {
    const handleKey = (e) => {
      if (gameState !== 'playing') return
      if (executing) return

      switch (e.key) {
        case 'ArrowUp': e.preventDefault(); addCommand('up'); break
        case 'ArrowDown': e.preventDefault(); addCommand('down'); break
        case 'ArrowLeft': e.preventDefault(); addCommand('left'); break
        case 'ArrowRight': e.preventDefault(); addCommand('right'); break
        case 'Enter': e.preventDefault(); result ? (result === 'success' ? nextLevel() : clearCommands()) : executeCommands(); break
        case 'Backspace': e.preventDefault(); removeLastCommand(); break
        case 'Escape': e.preventDefault(); clearCommands(); break
        default: break
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [gameState, executing, addCommand, removeLastCommand, clearCommands, executeCommands, result, nextLevel])

  const cellSize = Math.min(
    Math.floor((GAME_W - 40) / level.cols),
    Math.floor(280 / level.rows)
  )
  const gridW = cellSize * level.cols
  const gridH = cellSize * level.rows

  const renderGrid = () => (
    <div
      className="ca-grid"
      style={{ width: gridW, height: gridH }}
    >
      {level.grid.map((row, y) =>
        row.map((cell, x) => {
          const isPlayer = playerPos.x === x && playerPos.y === y
          const isGemCollected = collectedGems.has(`${x},${y}`)
          const isShake = shakeCell && shakeCell.x === x && shakeCell.y === y

          return (
            <div
              key={`${x}-${y}`}
              className={[
                'ca-cell',
                cell === CELL_WALL ? 'ca-cell-wall' : '',
                isShake ? 'ca-cell-shake' : '',
              ].join(' ')}
              style={{
                width: cellSize,
                height: cellSize,
                left: x * cellSize,
                top: y * cellSize,
              }}
            >
              {cell === CELL_STAR && !isPlayer && (
                <span className="ca-cell-icon ca-star">⭐</span>
              )}
              {cell === CELL_GEM && !isGemCollected && (
                <span className="ca-cell-icon ca-gem">💎</span>
              )}
              {cell === CELL_WALL && (
                <span className="ca-cell-icon">🧱</span>
              )}
              {isPlayer && (
                <span className={`ca-player ${result === 'success' ? 'ca-player-win' : ''} ${result === 'crash' ? 'ca-player-crash' : ''}`}>
                  🐱
                </span>
              )}
            </div>
          )
        })
      )}
    </div>
  )

  const renderCommands = () => (
    <div className="ca-commands-area">
      <div className="ca-commands-label">
        {localize("명령어 (", "Commands (")}{commands.length}/{level.maxCommands})
      </div>
      <div className="ca-commands-list">
        {commands.length === 0 && (
          <span className="ca-commands-empty">{localize("방향 버튼을 눌러 명령을 추가하세요", "Tap arrows to add commands")}</span>
        )}
        {commands.map((cmd, i) => (
          <span
            key={i}
            className={`ca-command-item ${executing && i === execStep ? 'ca-command-active' : ''} ${executing && i < execStep ? 'ca-command-done' : ''}`}
          >
            {DIR[cmd].emoji}
          </span>
        ))}
      </div>
    </div>
  )

  const renderControls = () => (
    <div className="ca-controls">
      <div className="ca-dir-pad">
        <button className="ca-dir-btn ca-dir-up" onClick={() => addCommand('up')} disabled={executing || !!result}>⬆️</button>
        <div className="ca-dir-mid">
          <button className="ca-dir-btn ca-dir-left" onClick={() => addCommand('left')} disabled={executing || !!result}>⬅️</button>
          <button className="ca-dir-btn ca-dir-right" onClick={() => addCommand('right')} disabled={executing || !!result}>➡️</button>
        </div>
        <button className="ca-dir-btn ca-dir-down" onClick={() => addCommand('down')} disabled={executing || !!result}>⬇️</button>
      </div>
      <div className="ca-action-btns">
        <button className="ca-run-btn" onClick={executeCommands} disabled={executing || commands.length === 0 || !!result}>
          {localize("▶️ 실행하기", "▶️ Run")}
        </button>
        <div className="ca-sub-btns">
          <button className="ca-action-btn ca-btn-undo" onClick={removeLastCommand} disabled={executing || commands.length === 0 || !!result}>
            {localize("↩️ 되돌리기", "↩️ Undo")}
          </button>
          <button className="ca-action-btn ca-btn-clear" onClick={clearCommands} disabled={executing}>
            {localize("🗑️ 지우기", "🗑️ Clear")}
          </button>
        </div>
      </div>
    </div>
  )

  const renderResultOverlay = () => {
    if (!result) return null

    if (result === 'success') {
      return (
        <div className="ca-overlay ca-overlay-success">
          <div className="ca-overlay-content">
            <span className="ca-overlay-emoji">🎉</span>
            <h2>{localize("레벨 클리어!", "Level clear!")}</h2>
            <p>{level.name} {localize("완료!", "Done!")}</p>
            <div className="ca-stars-display">
              {[1, 2, 3].map(i => (
                <span key={i} className={`ca-star-icon ${i <= earnedStars ? 'ca-star-earned' : ''}`}>
                  ⭐
                </span>
              ))}
            </div>
            <button className="ca-overlay-btn" onClick={nextLevel}>
              {levelIdx < LEVELS.length - 1 ? localize('다음 레벨 →', "Next level →") : localize('🏆 완료!', "🏆 Done!")}
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="ca-overlay ca-overlay-fail">
        <div className="ca-overlay-content">
          <span className="ca-overlay-emoji">{result === 'crash' ? '💥' : '🤔'}</span>
          <h2>{result === 'crash' ? localize('부딪혔어요!', "You hit a wall!") : localize('별에 도착 못했어요!', "You missed the star!")}</h2>
          <p>{localize("다시 시도해보세요!", "Try again!")}</p>
          <button className="ca-overlay-btn" onClick={clearCommands}>
            {localize("다시 도전 🔄", "Retry 🔄")}
          </button>
        </div>
      </div>
    )
  }

  if (gameState === 'menu') {
    return (
      <div ref={containerRef} className="ca-container">
        <Link to="/" className="ca-back-button">{localize("← 홈으로", "← Home")}</Link>
        <div className="ca-wrapper" style={{ width: GAME_W * scale, height: GAME_H * scale }}>
          <div className="ca-area" style={{ width: GAME_W, height: GAME_H, '--game-scale': scale, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <div className="ca-menu">
              <span className="ca-menu-emoji">🐱</span>
              <h1 className="ca-menu-title">{localize("코딩 어드벤처", "Code Adventure")}</h1>
              <p className="ca-menu-desc">
                {localize("명령어를 만들어서", "Build a program to")}<br />{localize("고양이를 별까지 데려가세요!", "guide the cat to the star!")}
              </p>
              <div className="ca-menu-features">
                <div className="ca-feature">{localize("🧩 30개 레벨", "🧩 30 levels")}</div>
                <div className="ca-feature">{localize("💎 보석 수집", "💎 Collect gems")}</div>
                <div className="ca-feature">{localize("🧠 코딩 사고력", "🧠 Think like a coder")}</div>
              </div>
              <button className="ca-menu-start" onClick={startGame}>
                {localize("시작하기 🚀", "Play 🚀")}
              </button>
              <div className="ca-level-select">
                <p className="ca-level-select-title">{localize("레벨 선택", "Pick a level")}</p>
                <div className="ca-level-btns">
                  {LEVELS.map((lv, i) => (
                    <button
                      key={i}
                      className={`ca-level-btn ${clearedLevels.has(i) ? 'ca-level-cleared' : ''}`}
                      onClick={() => startFromLevel(i)}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (gameState === 'complete') {
    return (
      <div ref={containerRef} className="ca-container">
        <Link to="/" className="ca-back-button">{localize("← 홈으로", "← Home")}</Link>
        <div className="ca-wrapper" style={{ width: GAME_W * scale, height: GAME_H * scale }}>
          <div className="ca-area" style={{ width: GAME_W, height: GAME_H, '--game-scale': scale, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <div className="ca-menu ca-complete">
              <span className="ca-menu-emoji">🏆</span>
              <h1 className="ca-menu-title">{localize("축하해요!", "Well done!")}</h1>
              <p className="ca-menu-desc">
                {localize("모든 레벨을 클리어했어요!", "You cleared every level!")}<br />
                {localize("당신은 코딩 마스터!", "You are a coding master!")}
              </p>
              <div className="ca-total-stars">
                {localize("총 ⭐", "Total ⭐")} {totalStars}{localize("개", "")}
              </div>
              <button className="ca-menu-start" onClick={startGame}>
                {localize("다시 도전 🔄", "Retry 🔄")}
              </button>
              <button className="ca-menu-start ca-menu-home" onClick={() => setGameState('menu')}>
                {localize("메뉴로", "Menu")}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="ca-container">
      <Link to="/" className="ca-back-button">{localize("← 홈으로", "← Home")}</Link>
      <div className="ca-wrapper" style={{ width: GAME_W * scale, height: GAME_H * scale }}>
        <div className="ca-area" style={{ width: GAME_W, height: GAME_H, '--game-scale': scale, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <div className="ca-hud">
            <span className="ca-level-label">Lv.{levelIdx + 1}</span>
            <span className="ca-level-name">{level.name}</span>
            <button className="ca-menu-btn" aria-label={localize("레벨 선택 메뉴", "Level menu")} onClick={() => { gameClock.clearTimeout(execTimerRef.current); setExecuting(false); setExecStep(-1); setGameState('menu') }}>☰</button>
          </div>
          <div className="ca-hint">{level.hint}</div>
          <div className="ca-grid-wrapper">
            {renderGrid()}
          </div>
          {renderCommands()}
          {renderControls()}
          {renderResultOverlay()}
        </div>
      </div>
      <div className="ca-instructions">
        {localize("방향키로 명령 추가 · Enter로 실행 · Backspace로 되돌리기", "Arrows add commands · Enter to run · Backspace to undo")}
      </div>
    </div>
  )
}

export default CodeAdventure
