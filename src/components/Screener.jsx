import { useState, useMemo } from 'react'
import SectorPulse from './SectorPulse'

// ── Palette ────────────────────────────────────────────────────────────────────
const STANCE = {
  Accumulate: { text: '#00ff88', bg: 'rgba(0,255,136,0.12)' },
  Hold:       { text: '#5BA3F5', bg: 'rgba(91,163,245,0.12)' },
  Watch:      { text: '#F5C842', bg: 'rgba(245,200,66,0.12)' },
  Avoid:      { text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
}

const SIGNAL_MAP = {
  BULLISH: { label: 'LONG',  text: '#00ff88', bg: 'rgba(0,255,136,0.12)' },
  BEARISH: { label: 'SHORT', text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
}
const WAIT_SIG = { label: 'WAIT', text: '#f59e0b', bg: 'rgba(245,158,11,0.12)' }

// ── Helpers ────────────────────────────────────────────────────────────────────
function seamColor(s) {
  if (s == null) return '#52525b'
  return s >= 8.0 ? '#00ff88' : s >= 6.5 ? '#f59e0b' : '#ef4444'
}

function signaColor(s) {
  if (s == null) return '#52525b'
  return s >= 80 ? '#00ff88' : s >= 65 ? '#f59e0b' : '#ef4444'
}

function pctColor(v) {
  if (v == null) return '#52525b'
  return v >= 0 ? '#00ff88' : '#ef4444'
}

function fmtPct(v) {
  if (v == null) return '—'
  return (v >= 0 ? '+' : '') + v.toFixed(2) + '%'
}

function fmtPrice(v) {
  if (v == null) return '—'
  return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function getBars(hist) {
  if (!hist) return null
  if (Array.isArray(hist)) return hist
  return hist.bars ?? hist.ohlcv ?? hist.candles ?? hist.data ?? null
}

function calcPerf(hist, days) {
  const bars = getBars(hist)
  if (!bars || bars.length < days + 1) return null
  const last = bars[bars.length - 1]
  const prev = bars[Math.max(0, bars.length - 1 - days)]
  const c1 = last?.close ?? last?.c
  const c2 = prev?.close ?? prev?.c
  if (!c1 || !c2) return null
  return ((c1 - c2) / c2) * 100
}

function sigInfo(sig) {
  const dir = sig?.engine?.direction?.toUpperCase()
  return SIGNAL_MAP[dir] ?? WAIT_SIG
}

// ── Column definitions ────────────────────────────────────────────────────────
const COLS = [
  { id: 'ticker',      label: 'Ticker',  sortable: true,  w: 72  },
  { id: 'company',     label: 'Company', sortable: false, w: 180 },
  { id: 'sector',      label: 'Sector',  sortable: false, w: 150 },
  { id: 'seam_score',  label: 'SEAM',    sortable: true,  w: 68  },
  { id: 'conviction',  label: 'Conv.',   sortable: false, w: 90  },
  { id: 'stance',      label: 'Stance',  sortable: false, w: 100 },
  { id: 'signa_score', label: 'Signa',   sortable: true,  w: 68  },
  { id: 'signal',      label: 'Signal',  sortable: false, w: 70  },
  { id: 'wyckoff',     label: 'Wyckoff', sortable: false, w: 150 },
  { id: 'price',       label: 'Price',   sortable: true,  w: 90  },
  { id: 'change',      label: 'Chg %',   sortable: true,  w: 75  },
  { id: '7d',          label: '7D',      sortable: false, w: 65  },
  { id: '30d',         label: '30D',     sortable: false, w: 65  },
  { id: '90d',         label: '90D',     sortable: false, w: 65  },
  { id: '1y',          label: '1Y',      sortable: false, w: 65  },
  { id: 'zone',        label: 'Zone',    sortable: false, w: 115 },
  { id: 'tv',          label: 'TV',      sortable: false, w: 36  },
]

const CELL = {
  padding: '0 12px',
  height: 38,
  display: 'flex',
  alignItems: 'center',
  fontSize: 12,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
}

export default function Screener({ watchlist, quotes, signals, histories, loading, onRowClick, onLoadHistory }) {
  const [sort, setSort] = useState({ col: 'seam_score', dir: 'desc' })
  const [stanceFilter, setStanceFilter] = useState('All')
  const [sectorFilter, setSectorFilter] = useState('All')
  const [signalFilter, setSignalFilter] = useState('All')
  const [search, setSearch] = useState('')

  const sectors = useMemo(() => ['All', ...new Set(watchlist.map(w => w.sector))], [watchlist])
  const hasHistory = Object.keys(histories).length > 0
  const sigLoading = loading.signals

  const rows = useMemo(() => {
    let list = [...watchlist]

    if (search.trim()) {
      const q = search.trim().toUpperCase()
      list = list.filter(r =>
        r.ticker.includes(q) || r.company.toUpperCase().includes(q)
      )
    }
    if (stanceFilter !== 'All') list = list.filter(r => r.stance === stanceFilter)
    if (sectorFilter !== 'All') list = list.filter(r => r.sector === sectorFilter)
    if (signalFilter !== 'All') {
      list = list.filter(r => {
        const info = sigInfo(signals[r.ticker])
        return info.label === signalFilter
      })
    }

    list.sort((a, b) => {
      let av, bv
      switch (sort.col) {
        case 'seam_score':  av = a.seam_score ?? -1;                                 bv = b.seam_score ?? -1;                                 break
        case 'signa_score': av = signals[a.ticker]?.engine?.score ?? -1;             bv = signals[b.ticker]?.engine?.score ?? -1;             break
        case 'price':       av = quotes[a.ticker]?.price ?? quotes[a.ticker]?.close ?? 0; bv = quotes[b.ticker]?.price ?? quotes[b.ticker]?.close ?? 0; break
        case 'change':      av = quotes[a.ticker]?.changePercent ?? -999;            bv = quotes[b.ticker]?.changePercent ?? -999;            break
        case 'ticker':      return sort.dir === 'asc' ? a.ticker.localeCompare(b.ticker) : b.ticker.localeCompare(a.ticker)
        default:            av = a.seam_score ?? -1;                                 bv = b.seam_score ?? -1;
      }
      return sort.dir === 'asc' ? av - bv : bv - av
    })

    return list
  }, [watchlist, quotes, signals, stanceFilter, sectorFilter, signalFilter, sort])

  const toggleSort = (col) =>
    setSort(s => ({ col, dir: s.col === col && s.dir === 'desc' ? 'asc' : 'desc' }))

  // ── Render ───────────────────────────────────────────────────────────────────
  const TH = ({ col }) => (
    <div
      onClick={col.sortable ? () => toggleSort(col.id) : undefined}
      style={{
        ...CELL,
        minWidth: col.w,
        width: col.w,
        color: sort.col === col.id ? '#fff' : '#52525b',
        cursor: col.sortable ? 'pointer' : 'default',
        userSelect: 'none',
        fontWeight: 500,
        fontSize: 11,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        position: 'sticky',
        top: 0,
        background: '#0a0a0a',
        zIndex: 1,
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      {col.label}
      {col.sortable && (
        <span style={{ marginLeft: 4, opacity: sort.col === col.id ? 1 : 0.3 }}>
          {sort.col === col.id ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}
        </span>
      )}
    </div>
  )

  const Cell = ({ w, children, style }) => (
    <div style={{ ...CELL, minWidth: w, width: w, ...style }}>
      {children}
    </div>
  )

  const Dot = ({ style }) => (
    <span style={{ color: '#52525b', fontSize: 11, ...style }}>—</span>
  )

  const Pending = () => (
    <span style={{ color: '#3f3f46', fontSize: 11 }}>…</span>
  )

  const Badge = ({ label, text, bg }) => (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: 5,
      fontSize: 11,
      fontWeight: 600,
      color: text,
      background: bg,
    }}>
      {label}
    </span>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <SectorPulse watchlist={watchlist} quotes={quotes} />

      {/* Filter bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '8px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)',
        flexWrap: 'wrap',
      }}>
        {/* Search */}
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search ticker or company…"
          style={{
            background: '#111', border: '1px solid rgba(255,255,255,0.08)',
            color: '#e4e4e7', fontSize: 12, padding: '4px 10px', borderRadius: 6,
            outline: 'none', width: 200, fontFamily: 'inherit',
          }}
          onFocus={e => e.currentTarget.style.borderColor = 'rgba(0,255,136,0.3)'}
          onBlur={e  => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
        />

        <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.08)' }} />

        {/* Stance tabs */}
        {['All', 'Accumulate', 'Hold', 'Watch', 'Avoid'].map(s => (
          <button
            key={s}
            onClick={() => setStanceFilter(s)}
            style={{
              padding: '4px 12px', borderRadius: 6, fontSize: 12, fontWeight: 500,
              cursor: 'pointer', border: 'none', transition: 'background 0.15s, color 0.15s',
              background: stanceFilter === s ? 'rgba(0,255,136,0.1)' : 'transparent',
              color: stanceFilter === s ? '#00ff88' : '#71717a',
            }}
          >
            {s}
          </button>
        ))}

        <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.08)' }} />

        {/* Sector */}
        <select
          value={sectorFilter}
          onChange={e => setSectorFilter(e.target.value)}
          style={{
            background: '#111', border: '1px solid rgba(255,255,255,0.08)',
            color: '#a1a1aa', fontSize: 12, padding: '4px 8px', borderRadius: 6,
            outline: 'none', cursor: 'pointer',
          }}
        >
          {sectors.map(s => <option key={s}>{s}</option>)}
        </select>

        <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.08)' }} />

        {/* Signal */}
        {['All', 'LONG', 'SHORT', 'WAIT'].map(s => (
          <button
            key={s}
            onClick={() => setSignalFilter(s)}
            style={{
              padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 500,
              cursor: 'pointer', border: 'none', transition: 'background 0.15s, color 0.15s',
              background: signalFilter === s ? 'rgba(255,255,255,0.08)' : 'transparent',
              color: signalFilter === s ? '#fff' : '#71717a',
            }}
          >
            {s}
          </button>
        ))}

        <div style={{ flex: 1 }} />

        {!hasHistory && (
          <button
            onClick={onLoadHistory}
            disabled={loading.history}
            style={{
              background: 'transparent', border: '1px solid rgba(255,255,255,0.08)',
              color: '#71717a', fontSize: 11, padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
            }}
          >
            {loading.history ? 'Loading…' : 'Load 7D / 30D / 90D / 1Y'}
          </button>
        )}

        <span style={{ color: '#3f3f46', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>
          {rows.length} stocks
        </span>
      </div>

      {/* Table */}
      <div style={{ flex: 1, overflowX: 'auto', overflowY: 'auto' }}>
        <div style={{ minWidth: COLS.reduce((s, c) => s + c.w, 0) }}>
          {/* Header row */}
          <div style={{ display: 'flex', background: '#0a0a0a', position: 'sticky', top: 0, zIndex: 2 }}>
            {COLS.map(c => <TH key={c.id} col={c} />)}
          </div>

          {/* Data rows */}
          {rows.map((stock) => {
            const q   = quotes[stock.ticker]
            const sig = signals[stock.ticker]
            const hi  = histories[stock.ticker]
            const sc  = STANCE[stock.stance] ?? {}
            const si  = sig ? sigInfo(sig) : null
            const price = q?.price ?? q?.close
            const chg   = q?.changePercent
            const engineScore = sig?.engine?.score

            return (
              <div
                key={stock.ticker}
                onClick={() => onRowClick(stock.ticker)}
                style={{
                  display: 'flex',
                  borderBottom: '1px solid rgba(255,255,255,0.03)',
                  cursor: 'pointer',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                className="fade-in"
              >
                {/* Ticker */}
                <Cell w={72}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: 12, color: sc.text ?? '#fff' }}>
                    {stock.ticker}
                  </span>
                </Cell>

                {/* Company */}
                <Cell w={180}>
                  <span style={{ color: '#d4d4d8', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 168 }}>
                    {stock.company}
                  </span>
                </Cell>

                {/* Sector */}
                <Cell w={150}>
                  <span style={{
                    padding: '2px 8px', borderRadius: 5, fontSize: 11,
                    background: 'rgba(255,255,255,0.05)', color: '#a1a1aa',
                  }}>
                    {stock.sector}
                  </span>
                </Cell>

                {/* SEAM Score */}
                <Cell w={68}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, color: seamColor(stock.seam_score) }}>
                    {stock.seam_score?.toFixed(2)}
                  </span>
                </Cell>

                {/* Conviction */}
                <Cell w={90}>
                  <span style={{ color: '#71717a', fontSize: 11 }}>{stock.conviction}</span>
                </Cell>

                {/* Stance */}
                <Cell w={100}>
                  <Badge label={stock.stance} text={sc.text} bg={sc.bg} />
                </Cell>

                {/* Signa Score */}
                <Cell w={68}>
                  {sig
                    ? <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, color: signaColor(engineScore) }}>{engineScore ?? '—'}</span>
                    : (sigLoading ? <Pending /> : <Dot />)
                  }
                </Cell>

                {/* Signal */}
                <Cell w={70}>
                  {si
                    ? <Badge label={si.label} text={si.text} bg={si.bg} />
                    : (sigLoading ? <Pending /> : <Dot />)
                  }
                </Cell>

                {/* Wyckoff */}
                <Cell w={150}>
                  <span style={{ color: '#a1a1aa', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 138 }}>
                    {sig?.data?.stageDescription ?? (sigLoading ? <Pending /> : '—')}
                  </span>
                </Cell>

                {/* Price */}
                <Cell w={90}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#e4e4e7' }}>
                    {q ? fmtPrice(price) : (loading.quotes ? <Pending /> : <Dot />)}
                  </span>
                </Cell>

                {/* Chg % */}
                <Cell w={75}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: pctColor(chg) }}>
                    {q ? fmtPct(chg) : (loading.quotes ? <Pending /> : '—')}
                  </span>
                </Cell>

                {/* 7D / 30D / 90D / 1Y */}
                {[[7, '7d'], [22, '30d'], [65, '90d'], [252, '1y']].map(([days, id]) => {
                  const v = calcPerf(hi, days)
                  return (
                    <Cell key={id} w={65}>
                      <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: hi ? pctColor(v) : '#3f3f46' }}>
                        {hi ? fmtPct(v) : '—'}
                      </span>
                    </Cell>
                  )
                })}

                {/* Zone */}
                <Cell w={115}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#71717a', fontSize: 11 }}>
                    {stock.accum_low && stock.accum_high
                      ? `$${stock.accum_low}–$${stock.accum_high}`
                      : '—'}
                  </span>
                </Cell>

                {/* TV link */}
                <Cell w={36} style={{ justifyContent: 'center' }}>
                  <a
                    href={`https://www.tradingview.com/chart/?symbol=${stock.ticker}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    title="Open in TradingView"
                    style={{ color: '#52525b', fontSize: 14, textDecoration: 'none', lineHeight: 1 }}
                    onMouseEnter={e => e.currentTarget.style.color = '#fff'}
                    onMouseLeave={e => e.currentTarget.style.color = '#52525b'}
                  >
                    ↗
                  </a>
                </Cell>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
