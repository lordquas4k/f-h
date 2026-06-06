import { useState, useCallback } from 'react'
import { signa } from '../lib/signa'

export function useSigna() {
  const [quotes, setQuotes] = useState({})
  const [signals, setSignals] = useState({})
  const [histories, setHistories] = useState({})
  const [loading, setLoading] = useState({ quotes: false, signals: false, history: false })
  const [lastUpdated, setLastUpdated] = useState(null)

  const fetchAll = useCallback(async (tickers) => {
    setLoading({ quotes: true, signals: true, history: false })
    setQuotes({})
    setSignals({})

    // Phase 1: quotes in parallel (fast)
    const quoteResults = await Promise.allSettled(
      tickers.map(t => signa.quote(t).then(d => [t, d]))
    )
    const qmap = {}
    for (const r of quoteResults) {
      if (r.status === 'fulfilled') {
        const [t, d] = r.value
        if (d && !d.error) qmap[t] = d
      }
    }
    setQuotes(qmap)
    setLastUpdated(new Date())
    setLoading(l => ({ ...l, quotes: false }))

    // Phase 2: signals sequentially (avoid hammering API)
    for (const ticker of tickers) {
      try {
        const d = await signa.signal(ticker)
        if (d && !d.error) setSignals(s => ({ ...s, [ticker]: d }))
      } catch (e) {
        console.error(`signal ${ticker}:`, e)
      }
    }
    setLoading(l => ({ ...l, signals: false }))
  }, [])

  const fetchHistory = useCallback(async (tickers) => {
    setLoading(l => ({ ...l, history: true }))
    const BATCH = 6
    for (let i = 0; i < tickers.length; i += BATCH) {
      const batch = tickers.slice(i, i + BATCH)
      const results = await Promise.allSettled(
        batch.map(t => signa.history(t, '1d', 365).then(d => [t, d]))
      )
      const update = {}
      for (const r of results) {
        if (r.status === 'fulfilled') {
          const [t, d] = r.value
          if (d) update[t] = d
        }
      }
      setHistories(s => ({ ...s, ...update }))
    }
    setLoading(l => ({ ...l, history: false }))
  }, [])

  const refresh = useCallback((tickers) => {
    setQuotes({})
    setSignals({})
    setHistories({})
    fetchAll(tickers)
  }, [fetchAll])

  return { quotes, signals, histories, loading, lastUpdated, fetchAll, fetchHistory, refresh }
}
