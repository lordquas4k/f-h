const C = {
  bg: '#0a0a0a',
  border: 'rgba(255,255,255,0.06)',
  accent: '#00ff88',
  secondary: '#a1a1aa',
}

function fmt(date) {
  if (!date) return null
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const NAV = [
  { id: 'screener', label: 'Screener',       icon: '⊞' },
  { id: 'compare',  label: 'Compare',        icon: '⇌' },
  { id: 'brief',    label: 'Morning Brief',  icon: '◈' },
]

export default function Layout({ view, setView, lastUpdated, onRefresh, tickerCount, loading, children }) {
  const busy = loading.quotes || loading.signals

  return (
    <div style={{ display: 'flex', height: '100vh', background: C.bg, color: '#fff', overflow: 'hidden' }}>
      {/* Sidebar */}
      <aside style={{
        width: 52,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 16,
        borderRight: `1px solid ${C.border}`,
        flexShrink: 0,
        gap: 4,
      }}>
        <div style={{
          fontFamily: "'IBM Plex Mono', monospace",
          color: C.accent,
          fontSize: 11,
          fontWeight: 600,
          marginBottom: 16,
          letterSpacing: '0.05em',
        }}>
          TH
        </div>
        {NAV.map(n => (
          <button
            key={n.id}
            onClick={() => setView(n.id)}
            title={n.label}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              border: 'none',
              cursor: 'pointer',
              fontSize: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: view === n.id ? 'rgba(0,255,136,0.1)' : 'transparent',
              color: view === n.id ? C.accent : '#52525b',
              transition: 'background 0.15s, color 0.15s',
            }}
            onMouseEnter={e => { if (view !== n.id) { e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(255,255,255,0.05)' } }}
            onMouseLeave={e => { if (view !== n.id) { e.currentTarget.style.color = '#52525b'; e.currentTarget.style.background = 'transparent' } }}
          >
            {n.icon}
          </button>
        ))}
      </aside>

      {/* Main area */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        {/* Topbar */}
        <header style={{
          height: 44,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 16px',
          borderBottom: `1px solid ${C.border}`,
          flexShrink: 0,
        }}>
          <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: '-0.01em' }}>Trading Hub</span>
          <span style={{ color: 'rgba(255,255,255,0.15)', fontSize: 11 }}>|</span>
          <span style={{ color: C.secondary, fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>
            {tickerCount} tickers
          </span>
          <div style={{ flex: 1 }} />
          {busy && (
            <span style={{ color: '#52525b', fontSize: 11 }}>
              {loading.quotes ? 'Fetching quotes…' : 'Fetching signals…'}
            </span>
          )}
          {lastUpdated && !busy && (
            <span style={{ color: '#52525b', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>
              {fmt(lastUpdated)}
            </span>
          )}
          <button
            onClick={onRefresh}
            disabled={busy}
            style={{
              background: 'transparent',
              border: `1px solid ${C.border}`,
              color: busy ? '#52525b' : C.secondary,
              fontSize: 11,
              padding: '3px 10px',
              borderRadius: 6,
              cursor: busy ? 'not-allowed' : 'pointer',
              transition: 'border-color 0.15s, color 0.15s',
            }}
          >
            ↺ Refresh
          </button>
        </header>

        {/* Page content */}
        <main style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
          {children}
        </main>
      </div>
    </div>
  )
}
