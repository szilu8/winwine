import { useState, useEffect } from 'react'
import { ToastProvider } from './components/Toast'
import HomePage from './components/HomePage'
import CreatePage from './components/CreatePage'
import JoinPage from './components/JoinPage'
import GamePage from './components/GamePage'
import ReadonlyPage from './components/ReadonlyPage'

// Persist session in sessionStorage so page refresh keeps you in the game
function saveSession(data) { sessionStorage.setItem('ww_session', JSON.stringify(data)) }
function loadSession() { try { return JSON.parse(sessionStorage.getItem('ww_session')) } catch { return null } }
function clearSession() { sessionStorage.removeItem('ww_session') }

export default function App() {
  const [page, setPage] = useState('home')
  const [gameCtx, setGameCtx] = useState(null)   // { room, player, isAdmin }
  const [readonlyRoom, setReadonlyRoom] = useState(null)

  // Restore session on reload
  useEffect(() => {
    const s = loadSession()
    if (s?.type === 'game') { setGameCtx(s.ctx); setPage('game') }
    else if (s?.type === 'readonly') { setReadonlyRoom(s.room); setPage('readonly') }
  }, [])

  function navigate(p) { clearSession(); setPage(p) }

  function enterGame(ctx) {
    setGameCtx(ctx)
    saveSession({ type: 'game', ctx })
    setPage('game')
  }

  function enterReadonly(room) {
    setReadonlyRoom(room)
    saveSession({ type: 'readonly', room })
    setPage('readonly')
  }

  function leaveGame() {
    clearSession()
    setGameCtx(null)
    setPage('home')
  }

  function onRoomClosed(updatedRoom) {
    // Update room in ctx and switch to readonly
    clearSession()
    setReadonlyRoom(updatedRoom)
    saveSession({ type: 'readonly', room: updatedRoom })
    setPage('readonly')
  }

  return (
    <>
      <ToastProvider />
      {page === 'home'     && <HomePage onNavigate={navigate} />}
      {page === 'create'   && <CreatePage onNavigate={navigate} onEnterGame={enterGame} />}
      {page === 'join'     && <JoinPage onNavigate={navigate} onEnterGame={enterGame} onEnterReadonly={enterReadonly} />}
      {page === 'game'     && gameCtx && (
        <GamePage
          room={gameCtx.room}
          player={gameCtx.player}
          isAdmin={gameCtx.isAdmin}
          onLeave={leaveGame}
          onRoomClosed={onRoomClosed}
        />
      )}
      {page === 'readonly' && readonlyRoom && <ReadonlyPage room={readonlyRoom} onHome={() => { clearSession(); setPage('home') }} />}
    </>
  )
}
