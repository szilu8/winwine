export default function HomePage({ onNavigate }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', minHeight:'100vh', padding:'2rem', textAlign:'center' }}>
      <div style={{ marginBottom:'3rem' }}>
        <div className="logo logo-lg">WinWine 🍷</div>
        <div style={{ color:'var(--muted)', fontSize:'.8rem', marginTop:'.4rem', letterSpacing:'.08em', textTransform:'uppercase' }}>
          Who's winning tonight?
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'1rem', width:'100%', maxWidth:'400px', marginBottom:'2rem' }}>
        <div className="card" style={{ cursor:'pointer', transition:'all .2s', padding:'1.5rem 1rem', textAlign:'center' }}
          onClick={() => onNavigate('create')}
          onMouseEnter={e => e.currentTarget.style.borderColor='var(--accent)'}
          onMouseLeave={e => e.currentTarget.style.borderColor='var(--border)'}
        >
          <div style={{ fontSize:'2rem', marginBottom:'.75rem' }}>🎯</div>
          <h3 style={{ fontSize:'.95rem', fontWeight:600, marginBottom:'.25rem' }}>New Game</h3>
          <p style={{ fontSize:'.78rem', color:'var(--muted)' }}>Create a room for tonight</p>
        </div>
        <div className="card" style={{ cursor:'pointer', transition:'all .2s', padding:'1.5rem 1rem', textAlign:'center' }}
          onClick={() => onNavigate('join')}
          onMouseEnter={e => e.currentTarget.style.borderColor='var(--accent)'}
          onMouseLeave={e => e.currentTarget.style.borderColor='var(--border)'}
        >
          <div style={{ fontSize:'2rem', marginBottom:'.75rem' }}>🔗</div>
          <h3 style={{ fontSize:'.95rem', fontWeight:600, marginBottom:'.25rem' }}>Join</h3>
          <p style={{ fontSize:'.78rem', color:'var(--muted)' }}>Got a code? Jump in!</p>
        </div>
      </div>

      <div style={{ fontSize:'.75rem', color:'var(--muted)', maxWidth:'280px', lineHeight:1.6 }}>
        ⚠️ Drink responsibly. 18+ only. Never drink and drive.
      </div>
    </div>
  )
}
