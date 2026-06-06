import { useMemo } from 'react'

export default function SectorPulse({ watchlist, quotes }) {
  const sectors = useMemo(() => {
    const map = new Map()
    for (const stock of watchlist) {
      if (!map.has(stock.sector)) map.set(stock.sector, stock.ticker)
    }
    return [...map.entries()]
  }, [watchlist])

  return (
    <div style={{
      display: 'flex',
      gap: 8,
      overflowX: 'auto',
      padding: '10px 16px',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
      scrollbarWidth: 'none',
    }}>
      {sectors.map(([sector, repTicker]) => {
        const q = quotes[repTicker]
        const chg = q?.changePercent ?? null
        const positive = chg != null && chg >= 0
        return (
          <div
            key={sector}
            style={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 12px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.06)',
              background: '#111',
              fontSize: 11,
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ color: '#a1a1aa' }}>{sector}</span>
            {chg != null ? (
              <span style={{
                fontFamily: "'IBM Plex Mono', monospace",
                fontWeight: 600,
                color: positive ? '#00ff88' : '#ef4444',
              }}>
                {positive ? '+' : ''}{chg.toFixed(2)}%
              </span>
            ) : (
              <span style={{ color: '#52525b', fontFamily: "'IBM Plex Mono', monospace" }}>—</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
