import { useState } from 'react'
import { createRoom, createPlayer } from '../lib/db'

export default function CreatePage({ onNavigate, onEnterGame }) {
  const [name, setName] = useState('')
  const [roomName, setRoomName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleCreate() {
    if (!name.trim()) return setError('Enter your name!')
    if (!roomName.trim()) return setError('Enter a room name!')
    setLoading(true); setError('')
    try {
      // We need admin_id before creating room — create a temp player id approach:
      // 1. Create room with placeholder, 2. Create player, 3. Update room admin_id
      // Simpler: create player first in a transaction-like flow
      const room = await createRoom(roomName.trim(), '00000000-0000-0000-0000-000000000000')
      const player = await createPlayer(room.id, name.trim())
      // update admin_id
      const { supabase } = await import('../lib/supabase')
      await supabase.from('rooms').update({ admin_id: player.id }).eq('id', room.id)
      onEnterGame({ room: { ...room, admin_id: player.id }, player, isAdmin: true })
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
          <div style={{ fontSize:'1.1rem', fontWeight:600, marginBottom:'1.25rem' }}>🎯 Create a new game</div>
          {error && <div className="error-box">{error}</div>}
          <div className="field"><label>Your name</label>
            <input type="text" placeholder="e.g. Alex" maxLength={20} value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key==='Enter' && handleCreate()} />
          </div>
          <div className="field"><label>Room name</label>
            <input type="text" placeholder="e.g. Friday Night" maxLength={30} value={roomName} onChange={e => setRoomName(e.target.value)} onKeyDown={e => e.key==='Enter' && handleCreate()} />
          </div>
          <button className="btn btn-primary" onClick={handleCreate} disabled={loading}>
            {loading ? 'Creating…' : 'Create Room 🚀'}
          </button>
        </div>
      </div>
    </div>
  )
}
