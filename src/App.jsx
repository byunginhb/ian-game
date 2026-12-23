import { localize } from './lib/locale.js'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import GameSession from './components/GameSession'
import { gameRedirects, games } from './data/games'
import './App.css'

const gamePages = {
  'building-puzzle': lazy(() => import('./pages/BuildingPuzzle')),
  'paper-army': lazy(() => import('./pages/PaperArmy')),
  'hide-and-boom': lazy(() => import('./pages/HideAndBoom')),
  'light-lab': lazy(() => import('./pages/LightLab')),
  'number-squad': lazy(() => import('./pages/NumberSquad')),
  'treasure-kingdom': lazy(() => import('./pages/TreasureKingdom')),
  'rhythm-party': lazy(() => import('./pages/RhythmParty')),
  'conquest': lazy(() => import('./pages/Conquest')),
  'song-ian': lazy(() => import('./pages/SongIan')),
  'poop-dodge': lazy(() => import('./pages/PoopDodge')),
  'missile-shoot': lazy(() => import('./pages/MissileShoot')),
  'brick-breaker': lazy(() => import('./pages/BrickBreaker')),
  'tetris': lazy(() => import('./pages/Tetris')),
  'suika': lazy(() => import('./pages/Suika')),
  'stack-tower': lazy(() => import('./pages/StackTower')),
  'code-adventure': lazy(() => import('./pages/CodeAdventure')),
  'word-puzzle': lazy(() => import('./pages/WordPuzzle')),
  'math-spell': lazy(() => import('./pages/MathSpell')),
  'monster-defense': lazy(() => import('./pages/MonsterDefense')),
  'fortress': lazy(() => import('./pages/Fortress')),
  'help-me': lazy(() => import('./pages/HelpMe')),
  'star-rescue': lazy(() => import('./pages/StarRescue')),
  'fruit-slash': lazy(() => import('./pages/FruitSlash')),
  'tower-defense': lazy(() => import('./pages/TowerDefense')),
  'magic-hanja': lazy(() => import('./pages/MagicHanja')),
  'lava-castle': lazy(() => import('./pages/LavaCastle')),
  'swimming-race': lazy(() => import('./pages/SwimmingRace')),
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
