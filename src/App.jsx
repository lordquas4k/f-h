import { useState, useMemo, useEffect, useCallback } from 'react'
import Layout from './components/Layout'
import Screener from './components/Screener'
import StockDetail from './components/StockDetail'
import Compare from './components/Compare'
import MorningBrief from './components/MorningBrief'
import { useWatchlist } from './hooks/useWatchlist'
import { useSigna } from './hooks/useSigna'

export default function App() {
  const [view, setView] = useState('screener')
  const [selectedTicker, setSelectedTicker] = useState(null)

  const watchlist = useWatchlist()
  const tickers = useMemo(() => watchlist.map(w => w.ticker), [watchlist])
  const { quotes, signals, histories, loading, lastUpdated, fetchAll, fetchHistory, refresh } = useSigna()

  useEffect(() => {
    fetchAll(tickers)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleRefresh = useCallback(() => refresh(tickers), [refresh, tickers])
  const handleLoadHistory = useCallback(() => fetchHistory(tickers), [fetchHistory, tickers])

  const openDetail = (ticker) => {
    setSelectedTicker(ticker)
    setView('detail')
  }

  return (
    <Layout
      view={view}
      setView={setView}
      lastUpdated={lastUpdated}
      onRefresh={handleRefresh}
      tickerCount={watchlist.length}
      loading={loading}
    >
      {view === 'screener' && (
        <Screener
          watchlist={watchlist}
          quotes={quotes}
          signals={signals}
          histories={histories}
          loading={loading}
          onRowClick={openDetail}
          onLoadHistory={handleLoadHistory}
        />
      )}
      {view === 'detail' && (
        <StockDetail
          ticker={selectedTicker}
          watchlist={watchlist}
          onBack={() => setView('screener')}
        />
      )}
      {view === 'compare' && (
        <Compare watchlist={watchlist} />
      )}
      {view === 'brief' && (
        <MorningBrief
          watchlist={watchlist}
          quotes={quotes}
          signals={signals}
          onOpenDetail={openDetail}
        />
      )}
    </Layout>
  )
}
