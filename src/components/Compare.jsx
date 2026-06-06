import { useState, useCallback, useRef, useEffect } from 'react'
import { signa } from '../lib/signa'

// ── helpers ───────────────────────────────────────────────────────────────────
const fmtPrice = v =>
  v == null ? '—' : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fmtMktCap = v => {
  if (!v) return '—'
  const n = Number(v), a = Math.abs(n)
  if (a >= 1e12) return `$${(n / 1e12).toFixed(2)}T`
  if (a >= 1e9)  return `$${(n / 1e9).toFixed(1)}B`
  return `$${(n / 1e6).toFixed(0)}M`
}

const fmtPE = v => v == null ? '—' : Number(v).toFixed(1) + 'x'
const fmtEPS = v => {
  if (v == null || v === '') return '—'
  const n = parseFloat(v)
  if (isNaN(n)) return '—'
  return (n >= 0 ? '$' : '-$') + Math.abs(n).toFixed(2)
}
const fmtDelta = v => {
  if (v == null) return '—'
  const sign = v >= 0 ? '+' : ''
  return sign + (v >= 0 ? '$' : '-$') + Math.abs(v).toFixed(2)
}
const fmtGrowth = v => {
  if (v == null) return '—'
  return (v >= 0 ? '+' : '') + v.toFixed(1) + '%'
}

function peColor(v) {
  if (v == null || isNaN(v)) return '#71717a'
  if (v < 0)   return '#ef4444'
  if (v < 15)  return '#00ff88'
  if (v < 25)  return '#4ade80'
  if (v < 35)  return '#f59e0b'
  if (v < 50)  return '#f97316'
  return '#ef4444'
}
function growthColor(v) {
  if (v == null) return '#a1a1aa'
  if (v >= 30) return '#00ff88'
  if (v >= 10) return '#4ade80'
  if (v >= 0)  return '#f59e0b'
  return '#ef4444'
}
function seamColor(v) {
  if (v == null) return '#52525b'
  if (v >= 8.0) return '#00ff88'
  if (v >= 6.5) return '#f59e0b'
  return '#ef4444'
}

// Derive P/E values from editable EPS + live price
function calcRow(row) {
  const p   = row.price
  const e0  = parseFloat(row.epsThis)  || null
  const e1  = parseFloat(row.epsNext)  || null
  const e2  = parseFloat(row.epsFwd2)  || null
  const pe0 = p && e0 && e0 > 0 ? p / e0 : null
  const pe1 = p && e1 && e1 > 0 ? p / e1 : null
  const pe2 = p && e2 && e2 > 0 ? p / e2 : null
  const delta  = e0 != null && e2 != null ? e2 - e0 : null
  const growth = e0 != null && e2 != null && e0 !== 0
    ? ((e2 - e0) / Math.abs(e0)) * 100 : null
  return { ...row, pe0, pe1, pe2, delta, growth }
}

// Export to CSV
function exportCSV(rows) {
  const headers = ['Ticker','Company','Price','Mkt Cap','EPS This Year','EPS Next Year','EPS Fwd 2Y','P/E TTM','1Y Fwd P/E','2Y Fwd P/E','2Y EPS Delta','2Y EPS Growth %','Rev Growth %','Gross Margin %','SEAM Score']
  const lines = rows.map(r => {
    const c = calcRow(r)
    return [
      r.ticker, r.company, r.price ?? '', fmtMktCap(r.mktCap),
      r.epsThis, r.epsNext, r.epsFwd2,
      c.pe0?.toFixed(1) ?? '', c.pe1?.toFixed(1) ?? '', c.pe2?.toFixed(1) ?? '',
      c.delta?.toFixed(2) ?? '', c.growth?.toFixed(1) ?? '',
      r.revGrowth?.toFixed(1) ?? '', r.grossMargin?.toFixed(1) ?? '',
      r.seamScore ?? '',
    ].join(',')
  })
  const blob = new Blob([[headers.join(','), ...lines].join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'valuation_compare.csv'
  a.click()
}

// ── Editable EPS cell ──────────────────────────────────────────────────────────
function EPSCell({ value, onChange }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState('')
  const inputRef = useRef(null)

  const start = () => {
    setDraft(value ?? '')
    setEditing(true)
    setTimeout(() => inputRef.current?.select(), 0)
  }
  const commit = () => {
    setEditing(false)
    const n = parseFloat(draft)
    onChange(isNaN(n) ? null : n)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false) }}
        style={{
          width: 72, fontFamily: "'IBM Plex Mono', monospace", fontSize: 12,
          background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.4)',
          color: '#00ff88', borderRadius: 4, padding: '2px 6px', outline: 'none', textAlign: 'right',
        }}
      />
    )
  }

  const n = parseFloat(value)
  const display = isNaN(n) ? '—' : fmtEPS(n)
  const color   = isNaN(n) ? '#3f3f46' : '#e4e4e7'

  return (
    <span
      onClick={start}
      title="Click to edit"
      style={{
        fontFamily: "'IBM Plex Mono', monospace", fontSize: 12,
        color, cursor: 'text', borderBottom: '1px dashed rgba(255,255,255,0.15)',
        padding: '1px 0',
      }}
    >
      {display}
    </span>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function Compare({ watchlist }) {
  const [input, setInput]     = useState('')
  const [rows, setRows]       = useState([])   // raw rows (with editable EPS fields)
  const [loading, setLoading] = useState(false)
  const [sortKey, setSortKey] = useState('pe0')
  const [sortAsc, setSortAsc] = useState(true)

  // Auto-load top 15 by SEAM score on first mount
  useEffect(() => {
    if (watchlist?.length) {
      const top15 = [...watchlist]
        .sort((a, b) => (b.seam_score ?? 0) - (a.seam_score ?? 0))
        .slice(0, 15)
        .map(w => w.ticker)
        .join(',')
      setInput(top15)
      fetchTickers(top15)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Project forward EPS from growth rate if no estimates
  function project(eps, growthRate, years) {
    if (eps == null || growthRate == null) return null
    return eps * Math.pow(1 + growthRate, years)
  }

  const fetchTickers = useCallback(async (rawInput) => {
    const tickers = rawInput
      .split(/[\s,;]+/)
      .map(t => t.trim().toUpperCase())
      .filter(Boolean)
    if (!tickers.length) return

    setLoading(true)
    const results = await Promise.allSettled(
      tickers.map(t =>
        Promise.allSettled([signa.quote(t), signa.fundamentals(t)])
          .then(([q, f]) => ({ ticker: t, quote: q.value ?? null, fund: f.value ?? null }))
      )
    )

    const newRows = results
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value)
      .map(({ ticker, quote, fund }) => {
        const price   = quote?.price ?? quote?.close ?? null
        const ki      = fund?.keyRatios
        const li      = fund?.latestIncome
        const est     = fund?.estimates ?? fund?.analystEstimates ?? null
        const profile = fund?.profile

        const eps         = li?.eps ?? null
        // epsGrowthYoY comes back as a full percentage (e.g. 66.67 = 66.67%), convert to decimal
        const growthRate  = li?.epsGrowthYoY != null ? li.epsGrowthYoY / 100 : null
        const epsNext     = est?.epsNextYear ?? est?.fwdEps1Y ?? project(eps, growthRate, 1)
        const epsFwd2     = est?.epsYear2    ?? est?.fwdEps2Y ?? project(eps, growthRate, 2)

        const revGrowth  = li?.revenueGrowthYoY != null
          ? li.revenueGrowthYoY * (Math.abs(li.revenueGrowthYoY) > 1 ? 1 : 100) : null
        const grossMargin = ki?.grossMarginPct ?? null

        const wl = watchlist?.find(w => w.ticker === ticker)

        return {
          ticker,
          company:     profile?.name ?? wl?.company ?? ticker,
          price,
          mktCap:      profile?.marketCap ?? null,
          epsThis:     eps  != null ? eps.toFixed(2)   : '',
          epsNext:     epsNext != null ? epsNext.toFixed(2) : '',
          epsFwd2:     epsFwd2 != null ? epsFwd2.toFixed(2) : '',
          revGrowth:   revGrowth != null ? (Math.abs(revGrowth) > 1 ? revGrowth : revGrowth * 100) : null,
          grossMargin: grossMargin != null ? (Math.abs(grossMargin) > 1 ? grossMargin : grossMargin * 100) : null,
          seamScore:   wl?.seam_score ?? null,
        }
      })

    setRows(prev => {
      const map = Object.fromEntries(prev.map(r => [r.ticker, r]))
      newRows.forEach(r => { map[r.ticker] = r })
      return Object.values(map)
    })
    setLoading(false)
  }, [watchlist])

  const updateEPS = (ticker, field, value) => {
    setRows(prev => prev.map(r =>
      r.ticker === ticker ? { ...r, [field]: value ?? '' } : r
    ))
  }

  const refreshPrices = useCallback(async () => {
    if (!rows.length) return
    setLoading(true)
    const results = await Promise.allSettled(rows.map(r => signa.quote(r.ticker)))
    setRows(prev => prev.map((r, i) => {
      const q = results[i].status === 'fulfilled' ? results[i].value : null
      const price = q?.price ?? q?.close ?? r.price
      return { ...r, price }
    }))
    setLoading(false)
  }, [rows])

  const removeRow  = ticker => setRows(r => r.filter(x => x.ticker !== ticker))
  const handleSort = key => {
    if (sortKey === key) setSortAsc(a => !a)
    else { setSortKey(key); setSortAsc(true) }
  }

  // Build computed rows
  const computed = rows.map(calcRow)
  const sorted = [...computed].sort((a, b) => {
    const va = a[sortKey] ?? (sortAsc ? Infinity : -Infinity)
    const vb = b[sortKey] ?? (sortAsc ? Infinity : -Infinity)
    if (typeof va === 'string') return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va)
    return sortAsc ? va - vb : vb - va
  })

  const SH = ({ label, sk, right = true, hint }) => (
    <th
      onClick={() => handleSort(sk)}
      title={hint}
      style={{
        padding: '10px 14px', textAlign: right ? 'right' : 'left',
        fontSize: 10, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase',
        color: sortKey === sk ? '#00ff88' : '#52525b',
        cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: '#111', position: 'sticky', top: 0, zIndex: 2,
      }}
    >
      {label}
      {sortKey === sk && <span style={{ marginLeft: 4 }}>{sortAsc ? '↑' : '↓'}</span>}
    </th>
  )

  const TD = ({ children, right = true, color, mono = true, bold = false }) => (
    <td style={{
      padding: '11px 14px', textAlign: right ? 'right' : 'left',
      fontSize: 12, borderBottom: '1px solid rgba(255,255,255,0.04)',
      fontFamily: mono ? "'IBM Plex Mono', monospace" : 'inherit',
      color: color ?? '#a1a1aa', fontWeight: bold ? 600 : 'normal',
      whiteSpace: 'nowrap',
    }}>
      {children}
    </td>
  )

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: 24, gap: 20 }}>

      {/* Header */}
      <div>
        <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>EPS &amp; Valuation</div>
        <div style={{ fontSize: 12, color: '#71717a', marginBottom: 18 }}>
          Current and forward EPS with live P/E calculations. Click any EPS cell to edit and recalculate instantly.
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <Btn disabled={loading} onClick={refreshPrices}>
            {loading ? 'Loading…' : '↺ Refresh Prices'}
          </Btn>
          <Btn disabled={loading} onClick={() => {
            const all = watchlist.map(w => w.ticker).join(',')
            setInput(all); fetchTickers(all)
          }}>All {watchlist.length}</Btn>
          {rows.length > 0 && <Btn onClick={() => exportCSV(computed)}>Export CSV</Btn>}
          {/* Add single ticker */}
          <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && fetchTickers(input)}
              placeholder="Add ticker…"
              style={{
                width: 130,
                background: '#111', border: '1px solid rgba(255,255,255,0.1)',
                color: '#fff', fontSize: 12, padding: '6px 12px', borderRadius: 7,
                fontFamily: "'IBM Plex Mono', monospace", outline: 'none',
              }}
              onFocus={e => e.currentTarget.style.borderColor = 'rgba(0,255,136,0.3)'}
              onBlur={e  => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
            />
            <Btn disabled={loading || !input.trim()} onClick={() => { fetchTickers(input); setInput('') }}>
              Add
            </Btn>
          </div>
        </div>
      </div>

      {/* Table */}
      {rows.length > 0 ? (
        <div style={{ flex: 1, overflow: 'auto', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <SH label="Company"       sk="company"    right={false} />
                <SH label="Price"         sk="price"      />
                <SH label="Mkt Cap"       sk="mktCap"     />
                <SH label="This Year EPS" sk="epsThis"    hint="Trailing / current year EPS. Click to edit." />
                <SH label="Next Year EPS" sk="epsNext"    hint="1Y forward EPS estimate. Click to edit." />
                <SH label="2Y Fwd EPS"    sk="epsFwd2"    hint="2Y forward EPS estimate. Click to edit." />
                <SH label="P/E"           sk="pe0"        />
                <SH label="1Y Fwd P/E"   sk="pe1"        />
                <SH label="2Y Fwd P/E"   sk="pe2"        />
                <SH label="2Y EPS Δ"     sk="delta"      />
                <SH label="2Y Growth"    sk="growth"     />
                <SH label="Rev Growth"   sk="revGrowth"  />
                <SH label="Gross Margin" sk="grossMargin"/>
                <SH label="SEAM"         sk="seamScore"  />
                <th style={{ background: '#111', borderBottom: '1px solid rgba(255,255,255,0.06)', position: 'sticky', top: 0, width: 32 }} />
              </tr>
            </thead>
            <tbody>
              {sorted.map((row, i) => (
                <tr
                  key={row.ticker}
                  style={{ background: i % 2 === 0 ? '#0d0d0d' : '#111' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,255,136,0.04)'}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? '#0d0d0d' : '#111'}
                >
                  {/* Company */}
                  <td style={{ padding: '11px 14px', borderBottom: '1px solid rgba(255,255,255,0.04)', whiteSpace: 'nowrap' }}>
                    <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: '#00ff88', fontWeight: 600, marginRight: 8 }}>
                      {row.ticker}
                    </span>
                    <span style={{ fontSize: 12, color: '#a1a1aa' }}>{row.company}</span>
                  </td>

                  <TD color="#e4e4e7">{fmtPrice(row.price)}</TD>
                  <TD color="#a1a1aa">{fmtMktCap(row.mktCap)}</TD>

                  {/* Editable EPS cells */}
                  <td style={{ padding: '11px 14px', textAlign: 'right', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <EPSCell value={row.epsThis}  onChange={v => updateEPS(row.ticker, 'epsThis', v)} />
                  </td>
                  <td style={{ padding: '11px 14px', textAlign: 'right', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <EPSCell value={row.epsNext}  onChange={v => updateEPS(row.ticker, 'epsNext', v)} />
                  </td>
                  <td style={{ padding: '11px 14px', textAlign: 'right', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <EPSCell value={row.epsFwd2}  onChange={v => updateEPS(row.ticker, 'epsFwd2', v)} />
                  </td>

                  {/* Computed P/E */}
                  <TD color={peColor(row.pe0)}>{fmtPE(row.pe0)}</TD>
                  <TD color={peColor(row.pe1)}>{fmtPE(row.pe1)}</TD>
                  <TD color={peColor(row.pe2)}>{fmtPE(row.pe2)}</TD>

                  {/* Delta & growth */}
                  <TD color={row.delta != null ? (row.delta >= 0 ? '#00ff88' : '#ef4444') : '#71717a'}>
                    {fmtDelta(row.delta)}
                  </TD>
                  <TD color={growthColor(row.growth)}>{fmtGrowth(row.growth)}</TD>
                  <TD color={growthColor(row.revGrowth)}>{row.revGrowth != null ? fmtGrowth(row.revGrowth) : '—'}</TD>
                  <TD color="#a1a1aa">{row.grossMargin != null ? row.grossMargin.toFixed(1) + '%' : '—'}</TD>
                  <TD color={seamColor(row.seamScore)}>{row.seamScore ?? '—'}</TD>

                  {/* Remove */}
                  <td style={{ padding: '11px 8px', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <button
                      onClick={() => removeRow(row.ticker)}
                      style={{ background: 'transparent', border: 'none', color: '#3f3f46', cursor: 'pointer', fontSize: 15, lineHeight: 1 }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = '#3f3f46'}
                    >×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#3f3f46', gap: 10 }}>
          <div style={{ fontSize: 36, opacity: 0.25 }}>⇌</div>
          <div style={{ fontSize: 13 }}>Enter tickers or load your watchlist to compare</div>
        </div>
      )}

      {rows.length > 0 && (
        <div style={{ fontSize: 10, color: '#3f3f46' }}>
          EPS values are pre-filled from Signa fundamentals. Click any EPS cell to override with your own estimate — P/E recalculates instantly.
        </div>
      )}
    </div>
  )
}

// ── Button helper ─────────────────────────────────────────────────────────────
function Btn({ children, onClick, disabled, primary }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '8px 16px', borderRadius: 8, fontSize: 12, fontWeight: primary ? 600 : 400,
        background: primary ? (disabled ? 'rgba(0,255,136,0.15)' : '#00ff88') : 'transparent',
        color: primary ? (disabled ? '#00ff88' : '#0a0a0a') : '#a1a1aa',
        border: primary ? 'none' : '1px solid rgba(255,255,255,0.1)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'opacity 0.15s',
      }}
      onMouseEnter={e => { if (!disabled && !primary) e.currentTarget.style.borderColor = 'rgba(255,255,255,0.3)' }}
      onMouseLeave={e => { if (!disabled && !primary) e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)' }}
    >
      {children}
    </button>
  )
}
