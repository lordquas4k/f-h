import { useEffect, useRef, memo } from 'react'
import {
  createChart, CandlestickSeries, LineSeries, HistogramSeries,
  ColorType, CrosshairMode,
} from 'lightweight-charts'
import { ema } from 'indicatorts'

const EMA_DEFS = [
  { period: 20,  color: '#00ff88' },
  { period: 50,  color: '#5BA3F5' },
  { period: 200, color: '#F5C842' },
]

function getBars(hist) {
  if (!hist) return null
  if (Array.isArray(hist)) return hist
  return hist.bars ?? hist.ohlcv ?? hist.candles ?? hist.data ?? null
}

function normalize(bars) {
  return bars
    .map(b => ({
      time:   Math.floor((b.t ?? b.time ?? b.timestamp ?? 0) / 1000),
      open:   b.o ?? b.open,
      high:   b.h ?? b.high,
      low:    b.l ?? b.low,
      close:  b.c ?? b.close,
      volume: b.v ?? b.volume ?? 0,
    }))
    .filter(c => c.time > 0 && c.open != null && c.close != null)
    .sort((a, b) => a.time - b.time)
}

export default memo(function PriceChart({ history, ticker }) {
  const containerRef = useRef(null)
  const chartRef     = useRef(null)

  useEffect(() => {
    const raw = getBars(history)
    if (!raw?.length || !containerRef.current) return

    const candles = normalize(raw)
    if (!candles.length) return

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#111' },
        textColor: '#71717a',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.04)' },
        horzLines: { color: 'rgba(255,255,255,0.04)' },
      },
      crosshair:       { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.08)' },
      timeScale:       { borderColor: 'rgba(255,255,255,0.08)', timeVisible: true, secondsVisible: false },
      width:  containerRef.current.clientWidth,
      height: 300,
    })
    chartRef.current = chart

    // ── Candlesticks ──────────────────────────────────────────────────────────
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor:         '#00ff88',
      downColor:       '#ef4444',
      borderUpColor:   '#00ff88',
      borderDownColor: '#ef4444',
      wickUpColor:     '#00ff88',
      wickDownColor:   '#ef4444',
    })
    candleSeries.setData(candles)

    // ── Volume histogram (bottom 18% of chart) ────────────────────────────────
    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat:  { type: 'volume' },
      priceScaleId: 'vol',
    })
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })
    volSeries.setData(candles.map(c => ({
      time:  c.time,
      value: c.volume,
      color: c.close >= c.open ? 'rgba(0,255,136,0.2)' : 'rgba(239,68,68,0.2)',
    })))

    // ── EMA lines ─────────────────────────────────────────────────────────────
    const closes = candles.map(c => c.close)
    for (const { period, color } of EMA_DEFS) {
      if (closes.length < period) continue
      const vals = ema(closes, { period })
      const series = chart.addSeries(LineSeries, {
        color,
        lineWidth:              1,
        priceLineVisible:       false,
        lastValueVisible:       true,
        crosshairMarkerVisible: false,
      })
      series.setData(
        candles
          .map((c, i) => ({ time: c.time, value: vals[i] }))
          .filter(d => d.value != null && isFinite(d.value))
      )
    }

    chart.timeScale().fitContent()

    // Resize observer
    const ro = new ResizeObserver(([entry]) => {
      chart.applyOptions({ width: entry.contentRect.width })
    })
    ro.observe(containerRef.current)

    return () => { ro.disconnect(); chart.remove(); chartRef.current = null }
  }, [history])

  const hasBars = !!getBars(history)?.length

  return (
    <div style={{
      background: '#111',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: 10,
      overflow: 'hidden',
    }}>
      {/* Legend bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 16px 4px', fontSize: 11 }}>
        <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: '#52525b', fontWeight: 600 }}>
          {ticker} · 1D
        </span>
        <div style={{ flex: 1 }} />
        {EMA_DEFS.map(({ period, color }) => (
          <span key={period} style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#52525b' }}>
            <span style={{ width: 14, height: 2, background: color, display: 'inline-block', borderRadius: 1 }} />
            <span style={{ color: '#71717a' }}>EMA{period}</span>
          </span>
        ))}
      </div>

      {hasBars
        ? <div ref={containerRef} style={{ width: '100%' }} />
        : <div style={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3f3f46', fontSize: 12, flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 24, opacity: 0.2 }}>◌</div>
            No price history — click "Load History" in the Screener first
          </div>
      }
    </div>
  )
})
