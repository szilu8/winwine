import { useState, useEffect } from 'react'
import { getPlayers, getDrinks } from '../lib/db'

export default function ReadonlyPage({ room, onHome }) {
  const [players, setPlayers] = useState([])
  const [drinks, setDrinks] = useState([])

  useEffect(() => {
    Promise.all([getPlayers(room.id), getDrinks(room.id)]).then(([p, d]) => {
      setPlayers(p || [])
      setDrinks(d || [])
    })
  }, [room.id])

  function getScore(playerId) {
    return drinks.filter(d => d.player_id === playerId).reduce((s, d) => s + Number(d.grams), 0)
  }

  const sorted = [...players].sort((a, b) => getScore(b.id) - getScore(a.id))
  const max = getScore(sorted[0]?.id) || 1

  return (
    <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh' }}>
      <div style={{ background:'var(--surface)', borderBottom:'1px solid var(--border)', padding:'.75rem 1rem', display:'flex', alignItems:'center', gap:'.75rem' }}>
        <div className="logo logo-sm">WinWine</div>
        <div style={{ flex:1, textAlign:'center', fontSize:'.82rem', color:'var(--muted)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', padding:'0 .5rem' }}>{room.name}</div>
        <span className="tag tag-closed">Closed</span>
      </div>
      <div style={{ background:'rgba(124,58,237,.08)', borderBottom:'1px solid rgba(124,58,237,.2)', padding:'.6rem 1rem', fontSize:'.82rem', color:'#a78bfa', textAlign:'center' }}>
        🔒 Room closed — final standings
      </div>
      <div style={{ padding:'1rem' }}>
        {sorted.map((p, i) => {
          const score = getScore(p.id)
          const pct = ((score / max) * 100).toFixed(1)
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`
          const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : ''
          return (
            <div key={p.id} className="player-row">
              <div className={`rank-badge ${rankClass}`}>{medal}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontWeight:600, fontSize:'.95rem' }}>{p.name}</div>
                <div className="player-bar-wrap"><div className="player-bar" style={{ width:`${pct}%` }} /></div>
              </div>
              <div style={{ textAlign:'right', flexShrink:0 }}>
                <div className="score-num">{score.toFixed(1)}</div>
                <div style={{ fontSize:'.7rem', color:'var(--muted)' }}>grams</div>
              </div>
            </div>
          )
        })}
        {sorted.length === 0 && <div style={{ textAlign:'center', color:'var(--muted)', padding:'2rem' }}>Loading…</div>}
      </div>
      <div style={{ padding:'1rem', marginTop:'auto' }}>
        <button className="btn btn-ghost" onClick={onHome}>← Back to home</button>
      </div>
    </div>
  )
}
