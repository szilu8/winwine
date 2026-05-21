import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import {
  getPlayers, getDrinks, getMessages, getCustomDrinks,
  addDrink, deleteDrink, sendMessage, updateReactions,
  addCustomDrink, closeRoom, calcGrams, cleanupExpiredRooms,
} from '../lib/db'
import { toast } from './Toast'

const BASE_DRINKS = [
  { id: 'beer',   name: 'Beer',   icon: '🍺', pct: 5 },
  { id: 'wine',   name: 'Wine',   icon: '🍷', pct: 12 },
  { id: 'whisky', name: 'Whisky', icon: '🥃', pct: 40 },
  { id: 'vodka',  name: 'Vodka',  icon: '🍸', pct: 40 },
  { id: 'gin',    name: 'Gin',    icon: '🌿', pct: 40 },
]
const REACTIONS = ['🔥', '💀']

export default function GamePage({ room: initialRoom, player, isAdmin, onLeave, onRoomClosed }) {
  const [room, setRoom] = useState(initialRoom)
  const [tab, setTab] = useState('leaderboard')
  const [players, setPlayers] = useState([])
  const [drinks, setDrinks] = useState([])
  const [messages, setMessages] = useState([])
  const [customDrinks, setCustomDrinks] = useState([])
  const [myReactions, setMyReactions] = useState({})
  const chatEndRef = useRef(null)

  // ── Load initial data ──────────────────────────────────────
  useEffect(() => {
    cleanupExpiredRooms().catch(() => {})
    loadAll()
  }, [])

  async function loadAll() {
    const [p, d, m, c] = await Promise.all([
      getPlayers(room.id),
      getDrinks(room.id),
      getMessages(room.id),
      getCustomDrinks(room.id),
    ])
    setPlayers(p || [])
    setDrinks(d || [])
    setMessages(m || [])
    setCustomDrinks(c || [])
  }

  // ── Realtime subscriptions ─────────────────────────────────
  useEffect(() => {
    const ch = supabase.channel(`room:${room.id}`)

    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${room.id}` },
      () => getPlayers(room.id).then(p => setPlayers(p || [])))

    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'drinks', filter: `room_id=eq.${room.id}` },
      () => getDrinks(room.id).then(d => setDrinks(d || [])))

    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
      () => getMessages(room.id).then(m => setMessages(m || [])))

    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'custom_drinks', filter: `room_id=eq.${room.id}` },
      () => getCustomDrinks(room.id).then(c => setCustomDrinks(c || [])))

    ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
      ({ new: updated }) => {
        setRoom(updated)
        if (updated.closed) onRoomClosed(updated)
      })

    ch.subscribe()
    return () => supabase.removeChannel(ch)
  }, [room.id])

  // ── Scroll chat to bottom ──────────────────────────────────
  useEffect(() => {
    if (tab === 'chat') chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, tab])

  // ── Leaderboard ────────────────────────────────────────────
  function getScore(playerId) {
    return drinks.filter(d => d.player_id === playerId).reduce((s, d) => s + Number(d.grams), 0)
  }

  // ── Header ─────────────────────────────────────────────────
  function Header() {
    const [showModal, setShowModal] = useState(false)
    function copyCode() {
      navigator.clipboard.writeText(room.code).catch(() => {})
      toast('Code copied! 📋')
      setShowModal(false)
    }
    return (
      <>
        <div style={{ background:'var(--surface)', borderBottom:'1px solid var(--border)', padding:'.75rem 1rem', display:'flex', alignItems:'center', gap:'.75rem', position:'sticky', top:0, zIndex:10 }}>
          <div className="logo logo-sm">WinWine</div>
          <div style={{ background:'var(--surface3)', border:'1px solid var(--border2)', borderRadius:6, padding:'.25rem .6rem', fontSize:'.78rem', fontFamily:"'Bebas Neue',sans-serif", letterSpacing:'.15em', color:'var(--accent)', cursor:'pointer' }}
            onClick={() => setShowModal(true)}>📋 {room.code}</div>
          <div style={{ flex:1, textAlign:'center', fontSize:'.82rem', color:'var(--muted)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', padding:'0 .4rem' }}>{room.name}</div>
          {room.closed && <span className="tag tag-closed">Closed</span>}
          {!room.closed && <button className="btn btn-ghost btn-sm" style={{ flexShrink:0 }} onClick={onLeave}>Leave</button>}
        </div>
        {showModal && (
          <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.75)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:50, padding:'1rem' }} onClick={() => setShowModal(false)}>
            <div className="card" style={{ maxWidth:340, width:'100%' }} onClick={e => e.stopPropagation()}>
              <div style={{ fontSize:'1.05rem', fontWeight:600, marginBottom:'1rem' }}>📋 Room code</div>
              <p style={{ fontSize:'.85rem', color:'var(--muted)', marginBottom:'.5rem' }}>Share with your friends:</p>
              <div style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:'3rem', textAlign:'center', color:'var(--accent)', letterSpacing:'.3em', margin:'.5rem 0 1rem' }}>{room.code}</div>
              <button className="btn btn-primary" style={{ marginBottom:'.5rem' }} onClick={copyCode}>Copy code 📋</button>
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Close</button>
            </div>
          </div>
        )}
      </>
    )
  }

  // ── Leaderboard tab ────────────────────────────────────────
  function LeaderboardTab() {
    const sorted = [...players].sort((a, b) => getScore(b.id) - getScore(a.id))
    const max = getScore(sorted[0]?.id) || 1
    return (
      <div style={{ padding:'1rem' }}>
        {sorted.map((p, i) => {
          const score = getScore(p.id)
          const pct = ((score / max) * 100).toFixed(1)
          const isMe = p.id === player.id
          const isAdminP = p.id === room.admin_id
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`
          const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : ''
          return (
            <div key={p.id} className={`player-row${isMe ? ' is-me' : ''}`}>
              <div className={`rank-badge ${rankClass}`}>{medal}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontWeight:600, fontSize:'.95rem', display:'flex', alignItems:'center', gap:'.4rem', flexWrap:'wrap' }}>
                  {p.name}
                  {isMe && <span className="tag tag-you">You</span>}
                  {isAdminP && <span className="tag tag-admin">Admin</span>}
                </div>
                <div className="player-bar-wrap">
                  <div className="player-bar" style={{ width:`${pct}%` }} />
                </div>
              </div>
              <div style={{ textAlign:'right', flexShrink:0 }}>
                <div className="score-num">{score.toFixed(1)}</div>
                <div style={{ fontSize:'.7rem', color:'var(--muted)' }}>grams</div>
              </div>
            </div>
          )
        })}
        {players.length === 0 && <div style={{ textAlign:'center', color:'var(--muted)', padding:'2rem' }}>No players yet…</div>}
      </div>
    )
  }

  // ── Drink tab ──────────────────────────────────────────────
  function DrinkTab() {
    const [step, setStep] = useState('pick') // 'pick' | 'amount'
    const [selected, setSelected] = useState(null) // {name, icon, pct}
    const [showOther, setShowOther] = useState(false)
    const [showAddForm, setShowAddForm] = useState(false)
    const [cl, setCl] = useState('')
    const [otherName, setOtherName] = useState('')
    const [otherPct, setOtherPct] = useState('')
    const [loading, setLoading] = useState(false)

    const myDrinks = drinks.filter(d => d.player_id === player.id)
    const myTotal = myDrinks.reduce((s, d) => s + Number(d.grams), 0)

    function pickDrink(d) {
      setSelected(d)
      setStep('amount')
      setShowOther(false)
    }

    async function confirmDrink() {
      const amount = parseFloat(cl)
      if (!amount || amount <= 0) return toast('Enter the amount in cl!')
      setLoading(true)
      try {
        await addDrink(room.id, player.id, { name: selected.name, icon: selected.icon, cl: amount, pct: selected.pct })
        toast(`+${calcGrams(amount, selected.pct).toFixed(1)}g added! 🍻`)
        setCl(''); setStep('pick'); setSelected(null)
      } catch (e) { toast('Error: ' + e.message) }
      finally { setLoading(false) }
    }

    async function handleDeleteDrink(id) {
      try { await deleteDrink(id) } catch (e) { toast('Error: ' + e.message) }
    }

    async function saveCustomDrink() {
      if (!otherName.trim()) return toast('Enter a drink name!')
      const p = parseFloat(otherPct)
      if (!p || p <= 0) return toast('Enter the alcohol %!')
      if (customDrinks.some(d => d.name.toLowerCase() === otherName.trim().toLowerCase()))
        return toast('That drink already exists!')
      try {
        await addCustomDrink(room.id, otherName.trim(), p)
        toast(`${otherName} saved! 🍹`)
        setOtherName(''); setOtherPct(''); setShowAddForm(false)
      } catch (e) { toast('Error: ' + e.message) }
    }

    if (step === 'amount' && selected) return (
      <div style={{ padding:'1rem', maxWidth:480, margin:'0 auto', width:'100%', flex:1 }}>
        <button style={{ background:'none', border:'none', color:'var(--muted)', cursor:'pointer', fontFamily:"'DM Sans',sans-serif", fontSize:'.85rem', padding:'.5rem 0', marginBottom:'.75rem', display:'flex', alignItems:'center', gap:'.3rem' }}
          onClick={() => { setStep('pick'); setSelected(null) }}>← Change drink</button>
        <div className="card" style={{ display:'flex', alignItems:'center', gap:'.75rem', marginBottom:'1rem', padding:'1rem' }}>
          <div style={{ fontSize:'2rem' }}>{selected.icon}</div>
          <div>
            <div style={{ fontWeight:600 }}>{selected.name}</div>
            <div style={{ fontSize:'.8rem', color:'var(--muted)' }}>{selected.pct}%</div>
          </div>
        </div>
        <div style={{ fontSize:'.78rem', color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:'.5rem' }}>How much? (cl)</div>
        <input className="cl-input" type="number" placeholder="50" min="1" max="3000" step="1"
          value={cl} onChange={e => setCl(e.target.value)} autoFocus />
        <div className="quick-amounts">
          <div style={{ fontSize:'.75rem', color:'var(--muted)', width:'100%', marginBottom:'.2rem' }}>Quick picks:</div>
          {[25,33,50,100,4,5].map(v => <button key={v} className="qa-btn" onClick={() => setCl(String(v))}>{v}cl</button>)}
        </div>
        <button className="btn btn-primary" onClick={confirmDrink} disabled={loading}>
          {loading ? 'Adding…' : 'Add drink ➕'}
        </button>

        {myDrinks.length > 0 && (
          <div style={{ marginTop:'1.5rem' }}>
            <div style={{ fontSize:'.78rem', color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:'.5rem' }}>My drinks tonight</div>
            {[...myDrinks].reverse().map(d => (
              <div key={d.id} className="drink-item">
                <div style={{ fontSize:'.85rem', display:'flex', alignItems:'center', gap:'.4rem', flexWrap:'wrap' }}>
                  {d.icon} <span>{d.name}</span> <span style={{ color:'var(--muted)', fontSize:'.75rem' }}>{d.cl}cl</span>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:'.5rem' }}>
                  <span className="grams-tag">+{Number(d.grams).toFixed(1)}g</span>
                  <button className="del-btn" onClick={() => handleDeleteDrink(d.id)}>✕</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )

    return (
      <div style={{ display:'flex', flexDirection:'column', flex:1 }}>
        <div style={{ padding:'1rem', maxWidth:480, margin:'0 auto', width:'100%', flex:1 }}>
          <div style={{ fontSize:'.78rem', color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:'.6rem' }}>Select a drink</div>
          <div className="drink-grid">
            {BASE_DRINKS.map(d => (
              <div key={d.id} className="drink-tile" onClick={() => pickDrink(d)}>
                <span className="tile-icon">{d.icon}</span>
                <span className="tile-name">{d.name}</span>
                <span className="tile-pct">{d.pct}%</span>
              </div>
            ))}
            <div className={`drink-tile${showOther ? ' active' : ''}`} onClick={() => setShowOther(o => !o)}>
              <span className="tile-icon">✏️</span>
              <span className="tile-name">Other</span>
              <span className="tile-pct">custom</span>
            </div>
          </div>

          {showOther && (
            <div className="other-panel">
              {customDrinks.length === 0
                ? <div style={{ fontSize:'.8rem', color:'var(--muted)', marginBottom:'.5rem' }}>No custom drinks yet.</div>
                : customDrinks.map((d, i) => (
                  <div key={d.id} className="other-drink-tile" onClick={() => pickDrink({ name: d.name, icon: '🍹', pct: d.pct })}>
                    🍹 <span style={{ flex:1 }}>{d.name}</span>
                    <span style={{ fontSize:'.75rem', color:'var(--muted)' }}>{d.pct}%</span>
                  </div>
                ))
              }
              <button className="add-dashed-btn" onClick={() => setShowAddForm(f => !f)}>+ Add new drink type</button>
              {showAddForm && (
                <div style={{ marginTop:'.6rem', display:'flex', flexDirection:'column', gap:'.5rem' }}>
                  <div className="field" style={{ marginBottom:0 }}><label>Drink name</label>
                    <input type="text" placeholder="e.g. Aperol Spritz" maxLength={30} value={otherName} onChange={e => setOtherName(e.target.value)} />
                  </div>
                  <div className="field" style={{ marginBottom:0 }}><label>Alcohol (%)</label>
                    <input type="number" placeholder="11" min="0.1" max="96" step="0.5" value={otherPct} onChange={e => setOtherPct(e.target.value)} />
                  </div>
                  <div style={{ display:'flex', gap:'.5rem' }}>
                    <button className="btn btn-primary btn-sm" style={{ flex:1 }} onClick={saveCustomDrink}>Save</button>
                    <button className="btn btn-ghost btn-sm" style={{ flex:1 }} onClick={() => setShowAddForm(false)}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {myDrinks.length > 0 && (
            <div style={{ marginTop:'1.25rem' }}>
              <div style={{ fontSize:'.78rem', color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em', marginBottom:'.5rem' }}>My drinks tonight</div>
              {[...myDrinks].reverse().map(d => (
                <div key={d.id} className="drink-item">
                  <div style={{ fontSize:'.85rem', display:'flex', alignItems:'center', gap:'.4rem', flexWrap:'wrap' }}>
                    {d.icon} <span>{d.name}</span> <span style={{ color:'var(--muted)', fontSize:'.75rem' }}>{d.cl}cl</span>
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:'.5rem' }}>
                    <span className="grams-tag">+{Number(d.grams).toFixed(1)}g</span>
                    <button className="del-btn" onClick={() => handleDeleteDrink(d.id)}>✕</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div style={{ background:'var(--surface)', borderTop:'1px solid var(--border)', padding:'.9rem 1rem', display:'flex', alignItems:'center', justifyContent:'space-between', flexShrink:0 }}>
          <div style={{ fontSize:'.85rem', color:'var(--muted)' }}>Total alcohol tonight</div>
          <div style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:'1.6rem', color:'var(--accent)' }}>
            {myTotal.toFixed(1)} <span style={{ fontSize:'.9rem', color:'var(--muted)' }}>g</span>
          </div>
        </div>
      </div>
    )
  }

  // ── Chat tab ───────────────────────────────────────────────
  function ChatTab() {
    const [text, setText] = useState('')
    const [sending, setSending] = useState(false)

    async function handleSend() {
      if (!text.trim() || room.closed) return
      setSending(true)
      try {
        await sendMessage(room.id, player.id, player.name, text.trim())
        setText('')
      } catch (e) { toast('Error: ' + e.message) }
      finally { setSending(false) }
    }

    async function toggleReaction(msg, emoji) {
      const current = msg.reactions || {}
      const myRx = myReactions[msg.id] || {}
      const newReactions = { ...current }
      const newMy = { ...myRx }
      if (myRx[emoji]) {
        newReactions[emoji] = Math.max(0, (current[emoji] || 1) - 1)
        delete newMy[emoji]
      } else {
        newReactions[emoji] = (current[emoji] || 0) + 1
        newMy[emoji] = true
      }
      setMyReactions(r => ({ ...r, [msg.id]: newMy }))
      try { await updateReactions(msg.id, newReactions) } catch (e) { toast('Error: ' + e.message) }
    }

    return (
      <div style={{ display:'flex', flexDirection:'column', flex:1, minHeight:0 }}>
        <div style={{ flex:1, overflowY:'auto', padding:'1rem', display:'flex', flexDirection:'column', gap:'.5rem' }}>
          {messages.length === 0 && <div style={{ textAlign:'center', color:'var(--muted)', padding:'2rem', fontSize:'.85rem' }}>No messages yet — say something! 👋</div>}
          {messages.map(m => {
            const mine = m.player_id === player.id
            const myRx = myReactions[m.id] || {}
            return (
              <div key={m.id} style={{ display:'flex', flexDirection:'column', maxWidth:'85%', alignSelf: mine ? 'flex-end' : 'flex-start', alignItems: mine ? 'flex-end' : 'flex-start' }}>
                {!mine && <div style={{ fontSize:'.72rem', color:'var(--muted)', marginBottom:'.2rem' }}>{m.player_name}</div>}
                <div style={{ padding:'.55rem .9rem', borderRadius:12, fontSize:'.88rem', lineHeight:1.45 }}
                  className={mine ? 'chat-bubble-mine' : 'chat-bubble-theirs'}>
                  {m.content}
                </div>
                <div style={{ display:'flex', gap:'.4rem', marginTop:'.3rem' }}>
                  {REACTIONS.map(r => {
                    const count = (m.reactions || {})[r] || 0
                    return (
                      <button key={r} className={`reaction-btn${myRx[r] ? ' reacted' : ''}`} onClick={() => toggleReaction(m, r)}>
                        {r}{count > 0 && <span style={{ fontSize:'.72rem', color:'var(--muted)' }}>{count}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
          <div ref={chatEndRef} />
        </div>
        {room.closed
          ? <div style={{ background:'rgba(124,58,237,.08)', borderTop:'1px solid rgba(124,58,237,.2)', padding:'.6rem 1rem', fontSize:'.82rem', color:'#a78bfa', textAlign:'center' }}>🔒 Room is closed</div>
          : (
            <div style={{ borderTop:'1px solid var(--border)', padding:'.75rem 1rem', display:'flex', gap:'.5rem', background:'var(--surface)', flexShrink:0 }}>
              <input style={{ flex:1, background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--radius-sm)', padding:'.6rem .9rem', color:'var(--text)', fontFamily:"'DM Sans',sans-serif", fontSize:'.9rem', outline:'none' }}
                placeholder="Say something…" maxLength={200} value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                onFocus={e => e.target.style.borderColor='var(--accent)'}
                onBlur={e => e.target.style.borderColor='var(--border)'}
              />
              <button style={{ background:'linear-gradient(135deg,var(--accent),var(--accent2))', border:'none', borderRadius:'var(--radius-sm)', padding:'.6rem .9rem', color:'#fff', cursor:'pointer', fontSize:'1rem', opacity: sending ? .6 : 1 }}
                onClick={handleSend} disabled={sending}>➤</button>
            </div>
          )
        }
      </div>
    )
  }

  // ── Admin tab ──────────────────────────────────────────────
  function AdminTab() {
    const [loading, setLoading] = useState(false)
    async function handleClose() {
      if (!confirm('Close the room? It becomes read-only for 48 hours, then all data is deleted.')) return
      setLoading(true)
      try { await closeRoom(room.id) } catch (e) { toast('Error: ' + e.message); setLoading(false) }
    }
    return (
      <div style={{ padding:'1rem' }}>
        <div className="card">
          <h3 style={{ fontSize:'.85rem', fontWeight:600, marginBottom:'.6rem', color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em' }}>Close the night</h3>
          <p style={{ fontSize:'.84rem', color:'var(--muted)', lineHeight:1.55 }}>
            The room becomes read-only. Final standings remain visible to anyone with the code for 48 hours, then all data is automatically deleted.
          </p>
          <button className="btn btn-danger" style={{ marginTop:'1rem' }} onClick={handleClose} disabled={loading}>
            {loading ? 'Closing…' : 'Close room 🌙'}
          </button>
        </div>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────
  const tabs = [
    { id: 'leaderboard', label: '🏆 Board' },
    { id: 'drink',       label: '🍺 Drink',  hidden: room.closed },
    { id: 'chat',        label: '💬 Chat',   hidden: room.closed },
    { id: 'admin',       label: '⚙️ Admin',  hidden: !isAdmin || room.closed },
  ].filter(t => !t.hidden)

  return (
    <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh' }}>
      <Header />
      <div className="tabs">
        {tabs.map(t => (
          <button key={t.id} className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>
        {tab === 'leaderboard' && <LeaderboardTab />}
        {tab === 'drink'       && <DrinkTab />}
        {tab === 'chat'        && <ChatTab />}
        {tab === 'admin'       && <AdminTab />}
      </div>
    </div>
  )
}
