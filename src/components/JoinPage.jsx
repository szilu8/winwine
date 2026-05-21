import { useState } from 'react'
import { getRoom, createPlayer } from '../lib/db'

export default function JoinPage({ onNavigate, onEnterGame, onEnterReadonly }) {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleJoin() {
    if (!code.trim()) return setError('Enter the room code!')
    if (!name.trim()) return setError('Enter your name!')
    setLoading(true); setError('')
    try {
      const room = await getRoom(code.trim())
      if (!room) return setError('Room not found!')
      if (room.closed) { onEnterReadonly(room); return }

      // Check name taken
      const { supabase } = await import('../lib/supabase')
      const { data: existing } = await supabase.from('players')
        .select('id').eq('room_id', room.id).ilike('name', name.trim()).maybeSingle()
      if (existing) return setError('That name is already taken in this room!')

      const player = await createPlayer(room.id, name.trim())
      onEnterGame({ room, player, isAdmin: false })
    } catch (e) {
      setError(e.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh' }}>
      <button className="btn btn-ghost btn-sm" style={{ width:'auto', alignSelf:'flex-start', margin:'1rem' }} onClick={() => onNavigate('home')}>← Back</button>
      <div style={{ padding:'0 1rem 2rem', display:'flex', justifyContent:'center' }}>
        <div className="card anim" style={{ width:'100%', maxWidth:'420px' }}>
          <div style={{ fontSize:'1.1rem', fontWeight:600, marginBottom:'1.25rem' }}>🔗 Join a game</div>
          {error && <div className="error-box">{error}</div>}
          <div className="field"><label>Room code</label>
            <input type="text" placeholder="AB123" maxLength={5}
              style={{ letterSpacing:'.2em', fontFamily:"'Bebas Neue', sans-serif", fontSize:'1.5rem' }}
              value={code} onChange={e => setCode(e.target.value.toUpperCase())}
              onKeyDown={e => e.key==='Enter' && handleJoin()} />
          </div>
          <div className="field"><label>Your name</label>
            <input type="text" placeholder="e.g. Mia" maxLength={20} value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key==='Enter' && handleJoin()} />
          </div>
          <button className="btn btn-primary" onClick={handleJoin} disabled={loading}>
            {loading ? 'Joining…' : 'Join 🍻'}
          </button>
        </div>
      </div>
    </div>
  )
}
