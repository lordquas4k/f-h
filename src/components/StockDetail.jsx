import { useState, useEffect } from 'react'
import AnalysisModal from './AnalysisModal'
import PriceChart from './PriceChart'
import MetricTooltip from './MetricTooltip'
import { signa } from '../lib/signa'

// ── Palette ────────────────────────────────────────────────────────────────────
const STANCE = {
  Accumulate: { text: '#00ff88', bg: 'rgba(0,255,136,0.12)' },
  Hold:       { text: '#5BA3F5', bg: 'rgba(91,163,245,0.12)' },
  Watch:      { text: '#F5C842', bg: 'rgba(245,200,66,0.12)' },
  Avoid:      { text: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
}

// ── Formatting helpers ─────────────────────────────────────────────────────────
const seamColor = s => s == null ? '#52525b' : s >= 8.0 ? '#00ff88' : s >= 6.5 ? '#f59e0b' : '#ef4444'
const pctColor  = v => (v ?? 0) >= 0 ? '#00ff88' : '#ef4444'

function fmtPrice(v) {
  if (v == null) return '—'
  return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtPct(v) {
  if (v == null) return '—'
  return (v >= 0 ? '+' : '') + Number(v).toFixed(1) + '%'
}
function fmtNum(v, dec = 1) { return v == null ? '—' : Number(v).toFixed(dec) }
function fmtMoney(v) {
  if (v == null) return '—'
  const n = Number(v), a = Math.abs(n)
  if (a >= 1e12) return `$${(n / 1e12).toFixed(2)}T`
  if (a >= 1e9)  return `$${(n / 1e9).toFixed(1)}B`
  if (a >= 1e6)  return `$${(n / 1e6).toFixed(1)}M`
  return `$${n.toFixed(0)}`
}
function getBars(hist) {
  if (!hist) return null
  return Array.isArray(hist) ? hist : (hist.bars ?? hist.ohlcv ?? hist.candles ?? hist.data ?? null)
}
function calcPerf(hist, days) {
  const bars = getBars(hist)
  if (!bars || bars.length < days + 1) return null
  const last = bars[bars.length - 1], prev = bars[Math.max(0, bars.length - 1 - days)]
  const c1 = last?.close ?? last?.c, c2 = prev?.close ?? prev?.c
  return (!c1 || !c2) ? null : ((c1 - c2) / c2) * 100
}

// ── SEAM text parsers ──────────────────────────────────────────────────────────
function extractStance(text) {
  if (!text) return null
  const m = text.match(/Investment Stance[:\s]+(.+?)(?=\n\n|\nStep\s+\d|$)/s)
  if (m) return m[1].replace(/\s+/g, ' ').trim()
  const s8 = text.match(/Step\s+8[^\n]+\n([\s\S]+?)(?=Step\s+9|$)/)
  return s8 ? s8[1].replace(/\s+/g, ' ').trim().slice(0, 400) : null
}

function extractThesis(text) {
  if (!text) return null
  const s9 = text.match(/Step\s+9[^\n]+\n([\s\S]+?)(?=---SEAM-DATA---|$)/)
  if (!s9) return null
  const body = s9[1].replace(/^Thesis\s*/i, '').trim()
  return body.slice(0, 400).replace(/\s+/g, ' ')
}

// ── Shared card shell ──────────────────────────────────────────────────────────
const CARD = { background: '#111', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '12px 16px' }

function Label({ children }) {
  return (
    <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#52525b', marginBottom: 10 }}>
      {children}
    </div>
  )
}

// ── Metric cards (fundamentals) ────────────────────────────────────────────────
function MetricCard({ label, value, color }) {
  return (
    <div style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 7, padding: '7px 10px' }}>
      <div style={{ fontSize: 11, color: '#52525b', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 14, fontWeight: 600, color: color ?? '#fff', lineHeight: 1 }}>{value ?? '—'}</div>
    </div>
  )
}
function MetricGroup({ title, cols = 4, children }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', color: '#71717a', marginBottom: 7, textTransform: 'uppercase' }}>{title}</div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6 }}>{children}</div>
    </div>
  )
}

// ── Small stat tile (technicals) ──────────────────────────────────────────────
function Stat({ label, value, color, sub }) {
  return (
    <div style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 7, padding: '7px 10px' }}>
      <div style={{ fontSize: 11, color: '#52525b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, fontWeight: 600, color: color ?? '#e4e4e7', lineHeight: 1 }}>{value ?? '—'}</div>
      {sub && <div style={{ fontSize: 11, color: '#71717a', marginTop: 3 }}>{sub}</div>}
    </div>
  )
}

// ── Pivot levels row ──────────────────────────────────────────────────────────
function PivotRow({ pivots, price }) {
  if (!pivots) return null
  const levels = [
    ['R3', pivots.r3, '#ef4444'], ['R2', pivots.r2, '#f87171'], ['R1', pivots.r1, '#fca5a5'],
    ['P',  pivots.pivot, '#a1a1aa'],
    ['S1', pivots.s1, '#86efac'], ['S2', pivots.s2, '#4ade80'], ['S3', pivots.s3, '#00ff88'],
  ]
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
      {levels.map(([lbl, val, col]) => (
        <div key={lbl} style={{
          flex: 1, minWidth: 52, background: '#1a1a1a', borderRadius: 6,
          border: `1px solid ${price && Math.abs(price - val) / price < 0.02 ? col : 'rgba(255,255,255,0.06)'}`,
          padding: '4px 6px', textAlign: 'center',
        }}>
          <div style={{ fontSize: 10, color: col, fontWeight: 600, letterSpacing: '0.04em' }}>{lbl}</div>
          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, color: '#e4e4e7', marginTop: 2 }}>{fmtPrice(val)}</div>
        </div>
      ))}
    </div>
  )
}

// ── EMA bar ───────────────────────────────────────────────────────────────────
function EMARow({ ema20, ema50, ema200, price }) {
  const above = (ema) => price && ema ? price > ema : null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
      {[['20 EMA', ema20], ['50 EMA', ema50], ['200 EMA', ema200]].map(([lbl, val]) => {
        const up = above(val)
        return (
          <div key={lbl} style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 7, padding: '7px 10px' }}>
            <div style={{ fontSize: 11, color: '#52525b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{lbl}</div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: up == null ? '#71717a' : up ? '#00ff88' : '#ef4444' }}>
              {fmtPrice(val)}
            </div>
            {up != null && <div style={{ fontSize: 11, color: up ? '#00ff88' : '#ef4444', marginTop: 2 }}>{up ? 'Above ↑' : 'Below ↓'}</div>}
          </div>
        )
      })}
    </div>
  )
}

// ── Performance bar ───────────────────────────────────────────────────────────
function PerfBar({ label, value }) {
  const max = 60, pct = Math.min(Math.abs(value ?? 0) / max * 100, 100), pos = (value ?? 0) >= 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ fontSize: 11, color: '#71717a', width: 28 }}>{label}</span>
      <div style={{ flex: 1, height: 4, background: 'rgba(255,255,255,0.05)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, borderRadius: 2, background: pos ? '#00ff88' : '#ef4444', opacity: 0.7 }} />
      </div>
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, width: 68, textAlign: 'right', color: value != null ? pctColor(value) : '#3f3f46' }}>
        {value != null ? fmtPct(value) : '—'}
      </span>
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function StockDetail({ ticker, watchlist, onBack }) {
  const stock = watchlist.find(w => w.ticker === ticker)
  const [liveData, setLiveData] = useState(null)
  const [analysisText, setAnalysisText] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)

  useEffect(() => {
    if (!ticker) return
    setLoading(true); setLiveData(null); setAnalysisText(null)
    Promise.all([
      Promise.allSettled([
        signa.quote(ticker),
        signa.signal(ticker),
        signa.fundamentals(ticker),
        signa.history(ticker, '1d', 365),
        signa.optionsFlow(ticker, 8),
        signa.darkPool(ticker, 8),
      ]),
      fetch(`/analyses/${ticker}.md`).then(r => r.ok ? r.text() : null).catch(() => null),
    ]).then(([results, mdText]) => {
      const [quote, signal, fundamentals, history, flow, darkPool] = results
      setLiveData({
        quote:        quote.status === 'fulfilled'        ? quote.value        : null,
        signal:       signal.status === 'fulfilled'       ? signal.value       : null,
        fundamentals: fundamentals.status === 'fulfilled' ? fundamentals.value : null,
        history:      history.status === 'fulfilled'      ? history.value      : null,
        flow:         flow.status === 'fulfilled'         ? flow.value         : null,
        darkPool:     darkPool.status === 'fulfilled'     ? darkPool.value     : null,
      })
      setAnalysisText(mdText)
      setLoading(false)
    })
  }, [ticker])

  if (!stock) return <div style={{ padding: 24, color: '#52525b' }}>Ticker not found.</div>

  const sc    = STANCE[stock.stance] ?? {}
  const q     = liveData?.quote
  const sig   = liveData?.signal
  const fund  = liveData?.fundamentals
  const hist  = liveData?.history
  const _flowRaw  = liveData?.flow
  const flow      = _flowRaw?.flow ?? (Array.isArray(_flowRaw) ? _flowRaw : null)
  const _dpRaw    = liveData?.darkPool
  const darkPool  = _dpRaw?.prints ?? (Array.isArray(_dpRaw) ? _dpRaw : null)
  const bars  = getBars(hist)
  const price = q?.price ?? q?.close
  const dir   = sig?.engine?.direction?.toUpperCase()
  const sigLabel = dir === 'BULLISH' ? 'LONG' : dir === 'BEARISH' ? 'SHORT' : 'WAIT'
  const sigColor = dir === 'BULLISH' ? '#00ff88' : dir === 'BEARISH' ? '#ef4444' : '#f59e0b'

  const d       = sig?.data
  const engine  = sig?.engine
  const signa_  = sig?.signa
  const pivots  = d?.pivotPoints

  const stanceText  = extractStance(analysisText)
  const thesisText  = extractThesis(analysisText)

  const zonePos = price && stock.accum_low && stock.accum_high
    ? Math.min(100, Math.max(0, ((price - stock.accum_low) / (stock.accum_high - stock.accum_low)) * 100))
    : null
  const inZone    = price && price >= stock.accum_low && price <= stock.accum_high
  const aboveZone = price && price > stock.accum_high

  const ki = fund?.keyRatios
  const li = fund?.latestIncome
  const lc = fund?.latestCashFlow

  return (
    <div style={{ height: '100%', overflowY: 'auto' }}>

      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '0 24px', height: 54,
        borderBottom: '1px solid rgba(255,255,255,0.06)', position: 'sticky', top: 0, background: '#0a0a0a', zIndex: 10,
      }}>
        <button onClick={onBack} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.08)', color: '#a1a1aa', fontSize: 12, padding: '4px 10px', borderRadius: 6, cursor: 'pointer' }}>
          ← Back
        </button>
        <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, fontSize: 18 }}>{ticker}</span>
        <span style={{ color: '#a1a1aa', fontSize: 13 }}>{stock.company}</span>
        <span style={{ padding: '2px 8px', borderRadius: 5, fontSize: 11, background: 'rgba(255,255,255,0.05)', color: '#a1a1aa' }}>{stock.sector}</span>
        <span style={{ padding: '3px 10px', borderRadius: 5, fontSize: 11, fontWeight: 600, color: sc.text, background: sc.bg }}>{stock.stance}</span>
        <div style={{ flex: 1 }} />
        <a href={`https://www.tradingview.com/chart/?symbol=${ticker}`} target="_blank" rel="noopener noreferrer"
          style={{ fontSize: 12, color: '#a1a1aa', textDecoration: 'none', border: '1px solid rgba(255,255,255,0.08)', padding: '5px 12px', borderRadius: 6 }}>
          Open in TradingView ↗
        </a>
      </div>

      {/* Price chart — full width */}
      <div style={{ padding: '14px 20px 0' }}>
        <PriceChart history={hist} ticker={ticker} />
      </div>

      <div style={{ display: 'flex', gap: 16, padding: '16px 20px', alignItems: 'flex-start' }}>

        {/* ════ LEFT PANEL ════ */}
        <div style={{ flex: 3, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>

          {/* ── Signa Signal + Full Technicals ── */}
          <div style={CARD}>
            <Label>Signa Analysis</Label>
            {loading ? <div style={{ color: '#3f3f46', fontSize: 12 }}>Loading…</div> : sig ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                {/* Top row: direction, scores, action */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ background: '#1a1a1a', border: `1px solid ${sigColor}33`, borderRadius: 8, padding: '9px 14px', minWidth: 80 }}>
                    <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 20, fontWeight: 700, color: sigColor, lineHeight: 1 }}>{sigLabel}</div>
                    <div style={{ fontSize: 11, color: '#52525b', marginTop: 3, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{engine?.direction}</div>
                  </div>
                  <MetricTooltip metricKey="engineScore" value={engine?.score} sector={stock.sector}>
                    <Stat label="Engine Score"  value={engine?.score}      color={engine?.score >= 80 ? '#00ff88' : engine?.score >= 60 ? '#f59e0b' : '#ef4444'} sub={`${engine?.confidence ?? '—'}% confidence`} />
                  </MetricTooltip>
                  <Stat label="Grade"         value={engine?.grade}      color="#00ff88" />
                  <Stat label="Action"        value={signa_?.action}     color={signa_?.action === 'BUY' ? '#00ff88' : signa_?.action === 'SELL' ? '#ef4444' : '#f59e0b'} />
                  <Stat label="Risk Rating"   value={signa_?.riskRating} color={signa_?.riskRating === 'LOW' ? '#00ff88' : signa_?.riskRating === 'HIGH' ? '#ef4444' : '#f59e0b'} />
                  <MetricTooltip metricKey="flowScore" value={signa_?.flowScore} sector={stock.sector}>
                    <Stat label="Flow Score"    value={signa_?.flowScore}  color={signa_?.flowScore >= 70 ? '#00ff88' : signa_?.flowScore >= 50 ? '#f59e0b' : '#ef4444'} />
                  </MetricTooltip>
                </div>

                {/* Wyckoff / Stage */}
                {d?.stageDescription && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <div style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 7, padding: '7px 10px', flex: 1 }}>
                      <div style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Wyckoff Phase</div>
                      <div style={{ fontSize: 13, fontWeight: 500, color: '#e4e4e7' }}>{d.stageDescription}</div>
                    </div>
                    {signa_?.stageStrength != null && (
                      <MetricTooltip metricKey="stageStrength" value={signa_.stageStrength} sector={stock.sector}>
                        <div style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 7, padding: '7px 10px', minWidth: 100 }}>
                          <div style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Stage Strength</div>
                          <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 16, fontWeight: 600, color: signa_.stageStrength >= 80 ? '#00ff88' : '#f59e0b' }}>
                            {signa_.stageStrength}%
                          </div>
                        </div>
                      </MetricTooltip>
                    )}
                    {d?.bias && (
                      <div style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 7, padding: '7px 10px', minWidth: 80 }}>
                        <div style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Bias</div>
                        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, fontWeight: 600, color: d.bias === 'bullish' ? '#00ff88' : d.bias === 'bearish' ? '#ef4444' : '#f59e0b', textTransform: 'capitalize' }}>{d.bias}</div>
                      </div>
                    )}
                  </div>
                )}

                {/* Technical indicators */}
                <div>
                  <div style={{ fontSize: 11, color: '#52525b', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>Technical Indicators</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                    <MetricTooltip metricKey="rsi" value={d?.rsi} sector={stock.sector}>
                      <Stat label="RSI"           value={d?.rsi != null ? fmtNum(d.rsi, 1) : '—'}             color={d?.rsi > 70 ? '#ef4444' : d?.rsi < 30 ? '#00ff88' : '#e4e4e7'} sub={d?.rsi > 70 ? 'Overbought' : d?.rsi < 30 ? 'Oversold' : 'Neutral'} />
                    </MetricTooltip>
                    <Stat label="MACD"          value={d?.macdBullish != null ? (d.macdBullish ? 'Bullish' : 'Bearish') : '—'} color={d?.macdBullish ? '#00ff88' : '#ef4444'} sub={d?.macdHist != null ? `Hist ${fmtNum(d.macdHist, 2)}` : undefined} />
                    <MetricTooltip metricKey="adx" value={d?.adx} sector={stock.sector}>
                      <Stat label="ADX"           value={d?.adx != null ? fmtNum(d.adx, 1) : '—'}             color={d?.adx > 40 ? '#00ff88' : d?.adx > 25 ? '#f59e0b' : '#71717a'} sub={d?.adx > 40 ? 'Strong trend' : d?.adx > 25 ? 'Trend present' : 'Weak trend'} />
                    </MetricTooltip>
                    <MetricTooltip metricKey="trendStrength" value={d?.trendStrength} sector={stock.sector}>
                      <Stat label="Trend Strength" value={d?.trendStrength != null ? fmtPct(d.trendStrength * 100) : '—'} color={d?.trendStrength > 0.7 ? '#00ff88' : d?.trendStrength > 0.4 ? '#f59e0b' : '#71717a'} />
                    </MetricTooltip>
                  </div>
                </div>

                {/* EMA Alignment */}
                {(d?.ema20 || d?.ema50 || d?.ema200) && (
                  <div>
                    <div style={{ fontSize: 11, color: '#52525b', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>EMA Alignment</div>
                    <EMARow ema20={d?.ema20} ema50={d?.ema50} ema200={d?.ema200} price={price} />
                  </div>
                )}

                {/* Key Levels — Pivots */}
                {pivots && (
                  <div>
                    <div style={{ fontSize: 11, color: '#52525b', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>Key Levels</div>
                    <PivotRow pivots={pivots} price={price} />
                  </div>
                )}

                {/* Signal triggers */}
                {d?.triggers && d.triggers.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, color: '#52525b', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>Signal Triggers</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {d.triggers.slice(0, 5).map((t, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12 }}>
                          <span style={{ color: '#00ff88', flexShrink: 0, marginTop: 1 }}>·</span>
                          <div>
                            <span style={{ color: '#e4e4e7', fontWeight: 500 }}>{t.name}</span>
                            {t.description && <span style={{ color: '#71717a', marginLeft: 6 }}>{t.description}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Chart patterns */}
                {d?.patterns && d.patterns.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, color: '#52525b', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>Chart Patterns</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {d.patterns.map((p, i) => (
                        <span key={i} style={{
                          padding: '3px 10px', borderRadius: 5, fontSize: 11, fontWeight: 500,
                          background: 'rgba(91,163,245,0.1)', color: '#5BA3F5',
                          border: '1px solid rgba(91,163,245,0.2)',
                        }}>
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Engine reasons */}
                {engine?.reasons && engine.reasons.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, color: '#52525b', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>Engine Reasons</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {engine.reasons.slice(0, 4).map((r, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 11 }}>
                          <span style={{ color: '#00ff88', flexShrink: 0, marginTop: 1 }}>·</span>
                          <span style={{ color: '#a1a1aa', lineHeight: 1.5 }}>{r}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : <div style={{ color: '#52525b', fontSize: 12 }}>No signal data available.</div>}
          </div>

          {/* Fundamentals */}
          <div style={CARD}>
            <Label>Fundamentals</Label>
            {loading ? <div style={{ color: '#3f3f46', fontSize: 12 }}>Loading…</div> : fund ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <MetricGroup title="Valuation">
                  <MetricTooltip metricKey="peRatio"     value={ki?.peRatio}     sector={stock.sector}>
                    <MetricCard label="P/E"       value={ki?.peRatio    ? fmtNum(ki.peRatio)    + 'x' : '—'} />
                  </MetricTooltip>
                  <MetricTooltip metricKey="evEbitda"    value={ki?.evEbitda}    sector={stock.sector}>
                    <MetricCard label="EV/EBITDA" value={ki?.evEbitda   ? fmtNum(ki.evEbitda)   + 'x' : '—'} />
                  </MetricTooltip>
                  <MetricTooltip metricKey="priceToBook" value={ki?.priceToBook} sector={stock.sector}>
                    <MetricCard label="P/Book"    value={ki?.priceToBook ? fmtNum(ki.priceToBook) + 'x' : '—'} />
                  </MetricTooltip>
                  <MetricTooltip metricKey="fcfYield"    value={ki?.fcfYield}    sector={stock.sector}>
                    <MetricCard label="FCF Yield" value={ki?.fcfYield   ? fmtPct(ki.fcfYield)        : '—'} color={ki?.fcfYield != null ? pctColor(ki.fcfYield) : undefined} />
                  </MetricTooltip>
                </MetricGroup>
                <MetricGroup title="Profitability & Growth">
                  <MetricTooltip metricKey="grossMarginPct"   value={ki?.grossMarginPct}  sector={stock.sector}>
                    <MetricCard label="Gross Margin"  value={ki?.grossMarginPct    ? fmtPct(ki.grossMarginPct)    : '—'} color={ki?.grossMarginPct    != null ? pctColor(ki.grossMarginPct)    : undefined} />
                  </MetricTooltip>
                  <MetricTooltip metricKey="operatingMargin"  value={li?.operatingMargin} sector={stock.sector}>
                    <MetricCard label="Op Margin"     value={li?.operatingMargin   ? fmtPct(li.operatingMargin)   : '—'} color={li?.operatingMargin   != null ? pctColor(li.operatingMargin)   : undefined} />
                  </MetricTooltip>
                  <MetricTooltip metricKey="netMargin"        value={li?.netMargin}       sector={stock.sector}>
                    <MetricCard label="Net Margin"    value={li?.netMargin         ? fmtPct(li.netMargin)         : '—'} color={li?.netMargin         != null ? pctColor(li.netMargin)         : undefined} />
                  </MetricTooltip>
                  <MetricCard label="Market Cap"    value={fmtMoney(fund.profile?.marketCap)} />
                  <MetricTooltip metricKey="revenueGrowthYoY" value={li?.revenueGrowthYoY} sector={stock.sector}>
                    <MetricCard label="Rev Gr YoY"   value={li?.revenueGrowthYoY  ? fmtPct(li.revenueGrowthYoY)  : '—'} color={li?.revenueGrowthYoY  != null ? pctColor(li.revenueGrowthYoY)  : undefined} />
                  </MetricTooltip>
                  <MetricTooltip metricKey="epsGrowthYoY"     value={li?.epsGrowthYoY}    sector={stock.sector}>
                    <MetricCard label="EPS Gr YoY"   value={li?.epsGrowthYoY      ? fmtPct(li.epsGrowthYoY)      : '—'} color={li?.epsGrowthYoY      != null ? pctColor(li.epsGrowthYoY)      : undefined} />
                  </MetricTooltip>
                  <MetricCard label="FCF"           value={fmtMoney(lc?.freeCashFlow)} />
                  <MetricCard label="EPS"           value={li?.eps ? '$' + Number(li.eps).toFixed(2) : '—'} />
                </MetricGroup>
              </div>
            ) : <div style={{ color: '#52525b', fontSize: 12 }}>No fundamentals data available.</div>}
          </div>

          {/* Performance */}
          <div style={CARD}>
            <Label>Performance</Label>
            {loading ? <div style={{ color: '#3f3f46', fontSize: 12 }}>Loading…</div> : bars ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[['7D', 7], ['30D', 22], ['90D', 65], ['1Y', 252]].map(([label, days]) => (
                  <PerfBar key={label} label={label} value={calcPerf(hist, days)} />
                ))}
              </div>
            ) : <div style={{ color: '#52525b', fontSize: 12 }}>No history data.</div>}
          </div>

          {/* Options Flow */}
          <div style={CARD}>
            <Label>Options Flow</Label>
            {loading ? <div style={{ color: '#3f3f46', fontSize: 12 }}>Loading…</div>
              : Array.isArray(flow) && flow.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {flow.slice(0, 5).map((item, i) => {
                    const side = (item.type ?? item.side ?? item.option_type ?? '').toLowerCase()
                    const isBull = side.includes('call') || side.includes('bull')
                    const isBear = side.includes('put') || side.includes('bear')
                    const color  = isBull ? '#00ff88' : isBear ? '#ef4444' : '#f59e0b'
                    const bg     = isBull ? 'rgba(0,255,136,0.1)' : isBear ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)'
                    return (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
                        <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, color, background: bg, fontFamily: "'IBM Plex Mono', monospace" }}>
                          {(item.type ?? item.side ?? item.option_type ?? '?').toUpperCase()}
                        </span>
                        <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#e4e4e7' }}>{item.strike ? `$${item.strike}` : ''}</span>
                        <span style={{ color: '#71717a' }}>{item.expiry ?? item.expiration ?? ''}</span>
                        <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#e4e4e7' }}>{item.premium ? fmtMoney(item.premium) : ''}</span>
                        <div style={{ flex: 1 }} />
                        <span style={{ color: '#71717a', fontSize: 11 }}>{item.sentiment ?? ''}</span>
                      </div>
                    )
                  })}
                </div>
              ) : <div style={{ color: '#52525b', fontSize: 12 }}>No options flow data available.</div>}
          </div>

          {/* Dark Pool */}
          <div style={CARD}>
            <Label>Dark Pool Prints</Label>
            {loading ? <div style={{ color: '#3f3f46', fontSize: 12 }}>Loading…</div>
              : Array.isArray(darkPool) && darkPool.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {darkPool.slice(0, 5).map((print, i) => {
                    const premium = parseFloat(print.premium)
                    const large   = premium >= 1_000_000
                    return (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
                        <span style={{
                          padding: '2px 7px', borderRadius: 4, fontSize: 10, fontWeight: 600,
                          fontFamily: "'IBM Plex Mono', monospace",
                          background: large ? 'rgba(0,255,136,0.12)' : 'rgba(255,255,255,0.05)',
                          color: large ? '#00ff88' : '#a1a1aa',
                        }}>
                          {print.size.toLocaleString()} sh
                        </span>
                        <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#e4e4e7' }}>
                          ${parseFloat(print.price).toFixed(2)}
                        </span>
                        <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: large ? '#00ff88' : '#71717a', fontWeight: large ? 600 : 400 }}>
                          {fmtMoney(premium)}
                        </span>
                        <div style={{ flex: 1 }} />
                        <span style={{ color: '#3f3f46', fontSize: 10 }}>
                          {print.executed_at ? new Date(print.executed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : <div style={{ color: '#52525b', fontSize: 12 }}>No dark pool prints available.</div>}
          </div>
        </div>

        {/* ════ RIGHT PANEL ════ */}
        <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>

          {/* SEAM Score — compact */}
          <div style={CARD}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 34, fontWeight: 700, color: seamColor(stock.seam_score), lineHeight: 1 }}>
                  {stock.seam_score?.toFixed(2)}
                </div>
                <div style={{ color: '#52525b', fontSize: 11, marginTop: 4 }}>SEAM Score</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ display: 'inline-block', padding: '4px 12px', borderRadius: 6, fontSize: 12, fontWeight: 600, color: sc.text, background: sc.bg }}>{stock.stance}</span>
                <div style={{ color: '#71717a', fontSize: 11, marginTop: 6 }}>{stock.conviction}</div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 11 }}>
              <div>
                <div style={{ color: '#52525b', marginBottom: 2 }}>Accum Zone</div>
                <div style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#e4e4e7' }}>${stock.accum_low} – ${stock.accum_high}</div>
              </div>
              <div>
                <div style={{ color: '#52525b', marginBottom: 2 }}>Date Analysed</div>
                <div style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#e4e4e7' }}>{stock.date_analysed}</div>
              </div>
            </div>
          </div>

          {/* SEAM Brief — investment stance + thesis, prominent */}
          <div style={CARD}>
            <Label>Investment Stance</Label>

            {(stanceText || stock.notes_summary) && (
              <div style={{
                borderLeft: '3px solid #00ff88',
                paddingLeft: 16,
                marginBottom: thesisText ? 18 : 0,
              }}>
                <p style={{
                  fontSize: 14,
                  fontWeight: 500,
                  color: '#ffffff',
                  lineHeight: 1.7,
                  margin: 0,
                  fontFamily: "'DM Sans', sans-serif",
                }}>
                  {stanceText ?? stock.notes_summary}
                </p>
              </div>
            )}

            {thesisText && (
              <>
                <div style={{ fontSize: 10, color: '#52525b', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', margin: '16px 0 10px' }}>
                  Investment Thesis
                </div>
                <p style={{ fontSize: 12, color: '#a1a1aa', lineHeight: 1.7, margin: 0 }}>
                  {thesisText}{thesisText.length >= 400 ? '…' : ''}
                </p>
              </>
            )}

            <button
              onClick={() => setShowModal(true)}
              style={{
                width: '100%', marginTop: 18, padding: '9px 0', fontSize: 12, fontWeight: 500,
                border: '1px solid rgba(0,255,136,0.2)', color: '#00ff88',
                background: 'transparent', borderRadius: 7, cursor: 'pointer',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,255,136,0.05)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              Full Analysis ↗
            </button>
          </div>

          {/* Price vs Accum Zone — compact */}
          {stock.accum_low && stock.accum_high && (
            <div style={{ ...CARD, padding: '14px 20px' }}>
              <Label>Price vs Accum Zone</Label>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: "'IBM Plex Mono', monospace", color: '#52525b', marginBottom: 5 }}>
                <span>${stock.accum_low}</span>
                <span>${stock.accum_high}</span>
              </div>
              <div style={{ position: 'relative', height: 8, background: 'rgba(0,255,136,0.08)', borderRadius: 4, border: '1px solid rgba(0,255,136,0.12)' }}>
                {zonePos !== null && (
                  <div style={{
                    position: 'absolute', top: '50%', left: `${zonePos}%`,
                    transform: 'translate(-50%, -50%)',
                    width: 12, height: 12, borderRadius: '50%',
                    border: '2px solid #0a0a0a',
                    background: inZone ? '#00ff88' : aboveZone ? '#f59e0b' : '#ef4444',
                  }} />
                )}
              </div>
              <div style={{ textAlign: 'center', marginTop: 6, fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", color: inZone ? '#00ff88' : aboveZone ? '#f59e0b' : '#ef4444' }}>
                {price ? fmtPrice(price) : '—'} · {inZone ? 'In zone' : aboveZone ? 'Above zone' : 'Below zone'}
              </div>
            </div>
          )}
        </div>
      </div>

      {showModal && <AnalysisModal ticker={ticker} onClose={() => setShowModal(false)} />}
    </div>
  )
}
