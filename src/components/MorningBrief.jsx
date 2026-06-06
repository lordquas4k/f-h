const CARD = {
  background: '#111',
  border: '1px solid rgba(255,255,255,0.06)',
  borderRadius: 10,
  padding: '18px 20px',
}

const STANCE = {
  Accumulate: '#00ff88',
  Hold:       '#5BA3F5',
  Watch:      '#F5C842',
  Avoid:      '#ef4444',
}

function fmtPrice(v) {
  if (v == null) return '—'
  return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtPct(v) {
  if (v == null) return '—'
  return (v >= 0 ? '+' : '') + Number(v).toFixed(2) + '%'
}
function fmtMoney(v) {
  if (!v) return '—'
  const n = Number(v), a = Math.abs(n)
  if (a >= 1e9) return `$${(n / 1e9).toFixed(1)}B`
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
  if (a >= 1e3) return `$${(n / 1e3).toFixed(0)}K`
  return `$${n.toFixed(0)}`
}
function pctColor(v) {
  return (v ?? 0) >= 0 ? '#00ff88' : '#ef4444'
}
function seamColor(v) {
  if (v == null) return '#52525b'
  return v >= 8.0 ? '#00ff88' : v >= 6.5 ? '#f59e0b' : '#ef4444'
}

function SectionLabel({ children }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 600, letterSpacing: '0.1em',
      textTransform: 'uppercase', color: '#52525b', marginBottom: 14,
    }}>
      {children}
    </div>
  )
}

function MoverRow({ stock, quote, signal, onClick }) {
  const price = quote?.price ?? quote?.close
  const chg   = quote?.changePercent
  const score = signal?.engine?.score
  const dir   = signal?.engine?.direction?.toUpperCase()
  const sigColor = dir === 'BULLISH' ? '#00ff88' : dir === 'BEARISH' ? '#ef4444' : '#f59e0b'

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.04)',
        cursor: 'pointer',
      }}
      onMouseEnter={e => e.currentTarget.style.opacity = '0.75'}
      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
    >
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, fontSize: 13, color: STANCE[stock.stance] ?? '#fff', width: 52, flexShrink: 0 }}>
        {stock.ticker}
      </span>
      <span style={{ fontSize: 12, color: '#71717a', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {stock.company}
      </span>
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: '#e4e4e7', width: 76, textAlign: 'right', flexShrink: 0 }}>
        {fmtPrice(price)}
      </span>
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: pctColor(chg), width: 68, textAlign: 'right', fontWeight: 600, flexShrink: 0 }}>
        {fmtPct(chg)}
      </span>
      {score != null && (
        <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, color: sigColor, width: 28, textAlign: 'right', flexShrink: 0 }}>
          {score}
        </span>
      )}
    </div>
  )
}

function ZoneRow({ stock, quote, onClick }) {
  const price     = quote?.price ?? quote?.close
  const inZone    = price && price >= stock.accum_low && price <= stock.accum_high
  const below     = price && price < stock.accum_low
  const pctToLow  = price && stock.accum_low ? ((price - stock.accum_low) / stock.accum_low) * 100 : null

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.04)',
        cursor: 'pointer',
      }}
      onMouseEnter={e => e.currentTarget.style.opacity = '0.75'}
      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
    >
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, fontSize: 13, color: STANCE[stock.stance] ?? '#fff', width: 52, flexShrink: 0 }}>
        {stock.ticker}
      </span>
      <span style={{ fontSize: 12, color: '#71717a', flex: 1 }}>
        ${stock.accum_low} – ${stock.accum_high}
      </span>
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: '#e4e4e7', flexShrink: 0 }}>
        {fmtPrice(price)}
      </span>
      <span style={{
        fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 5, flexShrink: 0,
        background: inZone ? 'rgba(0,255,136,0.12)' : below ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
        color: inZone ? '#00ff88' : below ? '#ef4444' : '#f59e0b',
      }}>
        {inZone ? 'In zone' : below ? 'Below' : pctToLow != null ? `+${pctToLow.toFixed(1)}% above` : 'Above'}
      </span>
    </div>
  )
}

function SignalRow({ stock, quote, signal, onClick }) {
  const price = quote?.price ?? quote?.close
  const chg   = quote?.changePercent
  const score = signal?.engine?.score
  const stage = signal?.data?.stageDescription
  const action = signal?.signa?.action

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.04)',
        cursor: 'pointer',
      }}
      onMouseEnter={e => e.currentTarget.style.opacity = '0.75'}
      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
    >
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, fontSize: 13, color: STANCE[stock.stance] ?? '#fff', width: 52, flexShrink: 0 }}>
        {stock.ticker}
      </span>
      <span style={{ fontSize: 11, color: '#71717a', width: 44, flexShrink: 0 }}>
        {seamColor(stock.seam_score) && (
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: seamColor(stock.seam_score) }}>{stock.seam_score}</span>
        )}
      </span>
      <span style={{ fontSize: 12, color: '#a1a1aa', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {stage ?? '—'}
      </span>
      {action && (
        <span style={{
          fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 5, flexShrink: 0,
          background: action === 'BUY' ? 'rgba(0,255,136,0.12)' : action === 'SELL' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
          color: action === 'BUY' ? '#00ff88' : action === 'SELL' ? '#ef4444' : '#f59e0b',
        }}>
          {action}
        </span>
      )}
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: '#00ff88', fontWeight: 600, width: 28, textAlign: 'right', flexShrink: 0 }}>
        {score}
      </span>
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: pctColor(chg), width: 64, textAlign: 'right', flexShrink: 0 }}>
        {fmtPct(chg)}
      </span>
    </div>
  )
}

export default function MorningBrief({ watchlist, quotes, signals, onOpenDetail }) {
  const now = new Date()
  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  // Stocks with live quote data
  const quoted = watchlist.filter(s => quotes[s.ticker])

  // Today's movers
  const movers = [...quoted]
    .map(s => ({ ...s, chg: quotes[s.ticker]?.changePercent ?? 0 }))
    .sort((a, b) => b.chg - a.chg)
  const topGainers = movers.slice(0, 5)
  const topLosers  = movers.slice(-5).reverse()

  // Zone analysis
  const inZone = quoted.filter(s => {
    const p = quotes[s.ticker]?.price ?? quotes[s.ticker]?.close
    return p && s.accum_low && s.accum_high && p >= s.accum_low && p <= s.accum_high
  })
  const approachingZone = quoted.filter(s => {
    const p = quotes[s.ticker]?.price ?? quotes[s.ticker]?.close
    if (!p || !s.accum_low) return false
    const pctAbove = ((p - s.accum_low) / s.accum_low) * 100
    return pctAbove > 0 && pctAbove <= 8  // within 8% above zone low
  }).sort((a, b) => {
    const pa = ((quotes[a.ticker]?.price - a.accum_low) / a.accum_low) * 100
    const pb = ((quotes[b.ticker]?.price - b.accum_low) / b.accum_low) * 100
    return pa - pb
  })

  // High conviction confluence: SEAM ≥ 7.0 + engine score ≥ 75 + LONG
  const highConviction = watchlist
    .filter(s => {
      const sig = signals[s.ticker]
      return (
        s.seam_score >= 7.0 &&
        sig?.engine?.direction === 'BULLISH' &&
        sig?.engine?.score >= 75
      )
    })
    .sort((a, b) => {
      const sa = signals[a.ticker]?.engine?.score ?? 0
      const sb = signals[b.ticker]?.engine?.score ?? 0
      return sb - sa
    })

  // Signal distribution
  const sigCounts = { LONG: 0, SHORT: 0, WAIT: 0, pending: 0 }
  for (const s of watchlist) {
    const sig = signals[s.ticker]
    if (!sig) { sigCounts.pending++; continue }
    const dir = sig.engine?.direction?.toUpperCase()
    if (dir === 'BULLISH') sigCounts.LONG++
    else if (dir === 'BEARISH') sigCounts.SHORT++
    else sigCounts.WAIT++
  }
  const totalSig = sigCounts.LONG + sigCounts.SHORT + sigCounts.WAIT
  const bullPct = totalSig ? Math.round((sigCounts.LONG / totalSig) * 100) : null

  // Watchlist avg change
  const changesArr = quoted.map(s => quotes[s.ticker]?.changePercent ?? 0)
  const avgChg = changesArr.length ? changesArr.reduce((a, b) => a + b, 0) / changesArr.length : null

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: 24 }}>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, color: '#52525b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
          {dateStr}
        </div>
        <div style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>Morning Brief</div>

        {/* Watchlist pulse */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {[
            { label: 'Watchlist Avg', value: avgChg != null ? fmtPct(avgChg) : '—', color: pctColor(avgChg) },
            { label: 'Bullish Signals', value: bullPct != null ? `${bullPct}%` : '—', color: bullPct != null && bullPct >= 50 ? '#00ff88' : '#f59e0b' },
            { label: 'In Zone', value: inZone.length, color: inZone.length > 0 ? '#00ff88' : '#52525b' },
            { label: 'Approaching', value: approachingZone.length, color: approachingZone.length > 0 ? '#f59e0b' : '#52525b' },
            { label: 'High Conviction', value: highConviction.length, color: highConviction.length > 0 ? '#00ff88' : '#52525b' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ background: '#111', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '10px 18px' }}>
              <div style={{ fontSize: 10, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>{label}</div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 20, fontWeight: 700, color }}>{value}</div>
            </div>
          ))}
          {/* Signal distribution bar */}
          {totalSig > 0 && (
            <div style={{ background: '#111', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '10px 18px', minWidth: 180 }}>
              <div style={{ fontSize: 10, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Signal Split</div>
              <div style={{ display: 'flex', height: 6, borderRadius: 3, overflow: 'hidden', gap: 1, marginBottom: 6 }}>
                <div style={{ flex: sigCounts.LONG, background: '#00ff88' }} />
                <div style={{ flex: sigCounts.WAIT, background: '#f59e0b' }} />
                <div style={{ flex: sigCounts.SHORT, background: '#ef4444' }} />
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 10, fontFamily: "'IBM Plex Mono', monospace" }}>
                <span style={{ color: '#00ff88' }}>{sigCounts.LONG}L</span>
                <span style={{ color: '#f59e0b' }}>{sigCounts.WAIT}W</span>
                <span style={{ color: '#ef4444' }}>{sigCounts.SHORT}S</span>
                {sigCounts.pending > 0 && <span style={{ color: '#3f3f46' }}>{sigCounts.pending}…</span>}
              </div>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* Top Gainers */}
        <div style={CARD}>
          <SectionLabel>Top Gainers</SectionLabel>
          {topGainers.length === 0
            ? <div style={{ color: '#3f3f46', fontSize: 12 }}>No data yet — refresh quotes</div>
            : topGainers.map(s => (
              <MoverRow key={s.ticker} stock={s} quote={quotes[s.ticker]} signal={signals[s.ticker]} onClick={() => onOpenDetail(s.ticker)} />
            ))
          }
        </div>

        {/* Top Losers */}
        <div style={CARD}>
          <SectionLabel>Top Losers</SectionLabel>
          {topLosers.length === 0
            ? <div style={{ color: '#3f3f46', fontSize: 12 }}>No data yet — refresh quotes</div>
            : topLosers.map(s => (
              <MoverRow key={s.ticker} stock={s} quote={quotes[s.ticker]} signal={signals[s.ticker]} onClick={() => onOpenDetail(s.ticker)} />
            ))
          }
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* In Accumulation Zone */}
        <div style={CARD}>
          <SectionLabel>In Accumulation Zone</SectionLabel>
          {inZone.length === 0
            ? <div style={{ color: '#3f3f46', fontSize: 12 }}>No stocks currently inside their zone</div>
            : inZone.map(s => (
              <ZoneRow key={s.ticker} stock={s} quote={quotes[s.ticker]} onClick={() => onOpenDetail(s.ticker)} />
            ))
          }
        </div>

        {/* Approaching Zone */}
        <div style={CARD}>
          <SectionLabel>Approaching Zone (&lt;8% above low)</SectionLabel>
          {approachingZone.length === 0
            ? <div style={{ color: '#3f3f46', fontSize: 12 }}>No stocks approaching their zone</div>
            : approachingZone.map(s => (
              <ZoneRow key={s.ticker} stock={s} quote={quotes[s.ticker]} onClick={() => onOpenDetail(s.ticker)} />
            ))
          }
        </div>
      </div>

      {/* High Conviction Confluence */}
      <div style={{ ...CARD, marginBottom: 16 }}>
        <SectionLabel>High Conviction Confluence — SEAM ≥ 7.0 + Signa Bullish ≥ 75</SectionLabel>
        {highConviction.length === 0
          ? <div style={{ color: '#3f3f46', fontSize: 12 }}>No stocks meeting confluence criteria right now</div>
          : highConviction.map(s => (
            <SignalRow key={s.ticker} stock={s} quote={quotes[s.ticker]} signal={signals[s.ticker]} onClick={() => onOpenDetail(s.ticker)} />
          ))
        }
      </div>

    </div>
  )
}
