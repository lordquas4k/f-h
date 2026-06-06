import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'

export default function AnalysisModal({ ticker, onClose }) {
  const [content, setContent] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/analyses/${ticker}.md`)
      .then(r => (r.ok ? r.text() : null))
      .then(text => { setContent(text); setLoading(false) })
      .catch(() => setLoading(false))
  }, [ticker])

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#0a0a0a', zIndex: 50,
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', height: 52, borderBottom: '1px solid rgba(255,255,255,0.06)',
        flexShrink: 0,
      }}>
        <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>
          {ticker} — Full SEAM Analysis
        </span>
        <button
          onClick={onClose}
          style={{
            background: 'none', border: 'none', color: '#a1a1aa', fontSize: 22,
            cursor: 'pointer', lineHeight: 1, padding: '0 4px',
          }}
        >
          ×
        </button>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '32px 24px', maxWidth: 860, margin: '0 auto', width: '100%' }}>
        {loading ? (
          <div style={{ color: '#52525b' }}>Loading…</div>
        ) : content ? (
          <div className="analysis-md" style={{ color: '#d4d4d8', lineHeight: 1.7, fontSize: 14 }}>
            <style>{`
              .analysis-md h1, .analysis-md h2 { color: #00ff88; margin-top: 1.5em; margin-bottom: 0.5em; }
              .analysis-md h3 { color: #e4e4e7; margin-top: 1.25em; margin-bottom: 0.4em; }
              .analysis-md p { margin-bottom: 0.85em; }
              .analysis-md ul, .analysis-md ol { padding-left: 1.5em; margin-bottom: 0.85em; }
              .analysis-md li { margin-bottom: 0.3em; }
              .analysis-md strong { color: #fff; }
              .analysis-md code { font-family: 'IBM Plex Mono', monospace; color: #00ff88; font-size: 0.9em; }
              .analysis-md pre { background: #111; border: 1px solid rgba(255,255,255,0.06); padding: 12px 16px; border-radius: 6px; overflow-x: auto; }
              .analysis-md hr { border-color: rgba(255,255,255,0.06); margin: 1.5em 0; }
              .analysis-md blockquote { border-left: 3px solid #00ff88; padding-left: 12px; color: #a1a1aa; }
            `}</style>
            <ReactMarkdown>{content}</ReactMarkdown>
          </div>
        ) : (
          <div style={{ color: '#52525b' }}>
            No full analysis yet. Run the SEAM pipeline for {ticker}.
          </div>
        )}
      </div>
    </div>
  )
}
