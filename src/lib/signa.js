const BASE = '/signa-mcp'
let _id = 0

async function call(tool, args) {
  const payload = {
    jsonrpc: '2.0',
    method: 'tools/call',
    params: { name: tool, arguments: args },
    id: ++_id,
  }
  const res = await fetch(BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`Signa HTTP ${res.status}`)

  const ct = res.headers.get('content-type') ?? ''
  let data
  if (ct.includes('text/event-stream')) {
    const text = await res.text()
    let result = null
    for (const line of text.split('\n')) {
      if (line.startsWith('data: ')) {
        try { result = JSON.parse(line.slice(6)) } catch {}
      }
    }
    data = result
  } else {
    data = await res.json()
  }

  if (!data) return null
  const rpcResult = data.result ?? data
  const content = rpcResult?.content
  if (Array.isArray(content) && content.length > 0) {
    try { return JSON.parse(content[0].text) } catch { return content[0].text }
  }
  return rpcResult
}

export const signa = {
  quote:        (ticker)                                => call('get_quote',       { ticker }),
  signal:       (ticker)                                => call('get_signal',      { sym: ticker }),
  history:      (symbol, timeframe = '1d', limit = 365) => call('get_history',    { symbol, timeframe, limit }),
  fundamentals: (ticker)                                => call('get_fundamentals', { ticker }),
  optionsFlow:  (ticker, limit = 8)                    => call('get_options_flow', { ticker, limit }),
  darkPool:     (ticker, limit = 8)                    => call('get_dark_pool',    { ticker, limit }),
  gex:          (symbol)                               => call('get_gex',          { symbol }),
}
