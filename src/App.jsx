import { localize } from './lib/locale.js'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import GameSession from './components/GameSession'
import { gameRedirects, games } from './data/games'
import { graphicsReady } from './lib/graphicsReady'
import './App.css'

const page = (load) => lazy(async () => (await Promise.all([load(), graphicsReady()]))[0])

const gamePages = {
  'building-puzzle': page(() => import('./pages/BuildingPuzzle')),
  'paper-army': page(() => import('./pages/PaperArmy')),
  'hide-and-boom': page(() => import('./pages/HideAndBoom')),
  'light-lab': page(() => import('./pages/LightLab')),
  'number-squad': page(() => import('./pages/NumberSquad')),
  'treasure-kingdom': page(() => import('./pages/TreasureKingdom')),
  'rhythm-party': page(() => import('./pages/RhythmParty')),
  'conquest': page(() => import('./pages/Conquest')),
  'song-ian': page(() => import('./pages/SongIan')),
  'poop-dodge': page(() => import('./pages/PoopDodge')),
  'missile-shoot': page(() => import('./pages/MissileShoot')),
  'brick-breaker': page(() => import('./pages/BrickBreaker')),
  'tetris': page(() => import('./pages/Tetris')),
  'suika': page(() => import('./pages/Suika')),
  'stack-tower': page(() => import('./pages/StackTower')),
  'code-adventure': page(() => import('./pages/CodeAdventure')),
  'word-puzzle': page(() => import('./pages/WordPuzzle')),
  'math-spell': page(() => import('./pages/MathSpell')),
  'monster-defense': page(() => import('./pages/MonsterDefense')),
  'fortress': page(() => import('./pages/Fortress')),
  'help-me': page(() => import('./pages/HelpMe')),
  'star-rescue': page(() => import('./pages/StarRescue')),
  'fruit-slash': page(() => import('./pages/FruitSlash')),
  'tower-defense': page(() => import('./pages/TowerDefense')),
  'magic-hanja': page(() => import('./pages/MagicHanja')),
  'lava-castle': page(() => import('./pages/LavaCastle')),
  'swimming-race': page(() => import('./pages/SwimmingRace')),
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        {games.map((game) => {
          const Game = gamePages[game.id]
          return <Route key={game.id} path={`/game/${game.id}`} element={
            <GameSession key={game.id} game={game}>
              <Suspense fallback={<div className="game-loading" role="status"><span aria-hidden="true">🕹️</span>{localize('게임을 준비하고 있어요…', 'Loading game…')}</div>}>
                <Game />
              </Suspense>
            </GameSession>
          } />
        })}
        {Object.entries(gameRedirects).map(([oldId, id]) => (
          <Route key={oldId} path={`/game/${oldId}`} element={<Navigate to={`/game/${id}`} replace />} />
        ))}
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
