import { useState, useRef, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { METRIC_DEFS } from '../lib/metricDefs'

// ── Spectrum bar ──────────────────────────────────────────────────────────────
function SpectrumBar({ def, value }) {
  const { spectrum, colors, labels } = def
  const min = spectrum[0]
  const max = spectrum[spectrum.length - 1]
  const clamped = Math.max(min, Math.min(max, value))
  const pct = ((clamped - min) / (max - min)) * 100

  // find which bucket the value is in for the label
  let bucketIdx = colors.length - 1
  for (let i = 0; i < spectrum.length - 1; i++) {
    if (value < spectrum[i + 1]) { bucketIdx = i; break }
  }
  const activeColor = colors[bucketIdx]
  const activeLabel = labels[bucketIdx]

  return (
    <div style={{ marginTop: 10 }}>
      {/* Label above marker */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 10, color: '#52525b' }}>
          {def.unit === '%' ? `${spectrum[0]}%` : `${spectrum[0]}${def.unit}`}
        </span>
        <span style={{ fontSize: 10, color: activeColor, fontWeight: 700 }}>{activeLabel}</span>
        <span style={{ fontSize: 10, color: '#52525b' }}>
          {def.unit === '%' ? `${spectrum[spectrum.length - 1]}%` : `${spectrum[spectrum.length - 1]}${def.unit}`}
        </span>
      </div>

      {/* Gradient bar */}
      <div style={{ position: 'relative', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.07)' }}>
        {/* Colored segments */}
        {colors.map((c, i) => {
          const segMin = spectrum[i]
          const segMax = spectrum[i + 1]
          const left  = ((segMin - min) / (max - min)) * 100
          const width = ((segMax - segMin) / (max - min)) * 100
          return (
            <div key={i} style={{
              position: 'absolute',
              left: `${left}%`,
              width: `${width}%`,
              height: '100%',
              background: c,
              opacity: 0.3,
              borderRadius: i === 0 ? '3px 0 0 3px' : i === colors.length - 1 ? '0 3px 3px 0' : 0,
            }} />
          )
        })}
        {/* Current value marker */}
        <div style={{
          position: 'absolute',
          left: `${pct}%`,
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: 10,
          height: 10,
          borderRadius: '50%',
          background: activeColor,
          border: '2px solid #111',
          boxShadow: `0 0 6px ${activeColor}88`,
          zIndex: 2,
        }} />
      </div>
    </div>
  )
}

// ── Floating popup ────────────────────────────────────────────────────────────
function TooltipPopup({ def, value, sector, anchorRect }) {
  const popupRef = useRef(null)
  const [style, setStyle] = useState({ opacity: 0 })

  useEffect(() => {
    if (!popupRef.current) return
    const el    = popupRef.current
    const vw    = window.innerWidth
    const vh    = window.innerHeight
    const W     = el.offsetWidth
    const H     = el.offsetHeight
    const cx    = anchorRect.left + anchorRect.width / 2

    let left = cx - W / 2
    let top  = anchorRect.top + window.scrollY - H - 10

    // clamp horizontally
    left = Math.max(8, Math.min(left, vw - W - 8))
    // flip below if not enough room above
    if (anchorRect.top - H - 10 < 8) {
      top = anchorRect.bottom + window.scrollY + 10
    }

    setStyle({ left, top, opacity: 1 })
  }, [anchorRect])

  const interpretation = def.interpret
    ? def.interpret(value, sector)
    : null

  const displayValue = def.unit === '%'
    ? `${typeof value === 'number' && value < 2 && value > -2 ? (value * 100).toFixed(1) : value.toFixed(1)}%`
    : typeof value === 'number'
      ? `${value % 1 === 0 ? value : value.toFixed(1)}${def.unit}`
      : String(value)

  return createPortal(
    <div ref={popupRef} style={{
      position:     'absolute',
      zIndex:       99999,
      width:        280,
      background:   '#161616',
      border:       '1px solid rgba(255,255,255,0.1)',
      borderRadius: 10,
      padding:      '14px 16px',
      boxShadow:    '0 12px 40px rgba(0,0,0,0.7)',
      pointerEvents: 'none',
      transition:   'opacity 0.12s',
      ...style,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{def.name}</span>
        <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, fontWeight: 700, color: '#00ff88' }}>
          {displayValue}
        </span>
      </div>

      {/* What is this */}
      <p style={{ margin: '0 0 10px', fontSize: 11, color: '#71717a', lineHeight: 1.5 }}>{def.what}</p>

      {/* Spectrum */}
      {typeof value === 'number' && <SpectrumBar def={def} value={value} />}

      {/* Interpretation */}
      {interpretation && (
        <p style={{ margin: '10px 0 0', fontSize: 11, color: '#a1a1aa', lineHeight: 1.6 }}>
          {interpretation}
        </p>
      )}
    </div>,
    document.body
  )
}

// ── Public wrapper ────────────────────────────────────────────────────────────
export default function MetricTooltip({ metricKey, value, sector, children }) {
  const [anchorRect, setAnchorRect] = useState(null)
  const timeoutRef = useRef(null)
  const wrapperRef = useRef(null)
  const def = metricKey ? METRIC_DEFS[metricKey] : null

  const onEnter = useCallback(() => {
    clearTimeout(timeoutRef.current)
    // display:contents has no layout box — get rect from first real child
    const el = wrapperRef.current?.firstElementChild ?? wrapperRef.current
    if (el) setAnchorRect(el.getBoundingClientRect())
  }, [])

  const onLeave = useCallback(() => {
    timeoutRef.current = setTimeout(() => setAnchorRect(null), 80)
  }, [])

  if (!def || value == null) return children

  return (
    <div
      ref={wrapperRef}
      style={{ display: 'contents' }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      {children}
      {anchorRect && (
        <TooltipPopup
          def={def}
          value={value}
          sector={sector}
          anchorRect={anchorRect}
        />
      )}
    </div>
  )
}
