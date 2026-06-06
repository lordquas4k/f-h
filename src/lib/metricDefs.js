// Sector-typical P/E averages for contextual comparison
const SECTOR_PE = {
  'Semiconductors':         30,
  'Software':               35,
  'Information Technology': 28,
  'Technology':             28,
  'Communication Services': 22,
  'Social Media':           25,
  'Networking':             26,
  'Energy':                 14,
  'Industrials':            22,
  'Transportation':         18,
  'E-Commerce / Cloud':     28,
  'Consumer Discretionary': 24,
  'Financials':             14,
  'Health Care':            22,
  'Materials':              18,
  default:                  22,
}
function spe(sector) { return SECTOR_PE[sector] ?? SECTOR_PE.default }

// spectrum: array of breakpoints. colors: one per gap between breakpoints.
export const METRIC_DEFS = {

  // ── Valuation ───────────────────────────────────────────────────────────────
  peRatio: {
    name: 'P/E Ratio',
    what: 'Price ÷ trailing 12-month EPS. How much investors pay for $1 of current earnings.',
    unit: 'x',
    spectrum: [0, 12, 20, 30, 45, 70],
    colors:   ['#00ff88', '#4ade80', '#f59e0b', '#f97316', '#ef4444'],
    labels:   ['Cheap', 'Fair', 'Elevated', 'Expensive', 'Very Expensive'],
    interpret(v, sector) {
      const avg = spe(sector)
      const diff = Math.round(((v - avg) / avg) * 100)
      const sign = diff >= 0 ? `+${diff}%` : `${diff}%`
      if (v < 12)        return `Deep value territory. Well below sector avg (~${avg}x). Could signal undervaluation — or earnings risk. Verify quality.`
      if (v < avg * 0.9) return `Below sector avg (~${avg}x, ${sign} vs peers). Attractive if earnings are stable.`
      if (v < avg * 1.1) return `In line with sector avg (~${avg}x). Market is pricing this stock fairly relative to peers.`
      if (v < avg * 1.5) return `${sign} above sector avg (~${avg}x). Growth premium — the market expects above-average earnings expansion.`
      return `${sign} above sector avg (~${avg}x). Very demanding multiple. Requires sustained hypergrowth to justify. Limited margin of safety.`
    },
  },

  evEbitda: {
    name: 'EV / EBITDA',
    what: 'Enterprise Value ÷ EBITDA. Capital-structure-neutral valuation. Useful for comparing companies with different debt levels.',
    unit: 'x',
    spectrum: [0, 6, 12, 20, 30, 50],
    colors:   ['#00ff88', '#4ade80', '#f59e0b', '#f97316', '#ef4444'],
    labels:   ['Cheap', 'Fair', 'Elevated', 'Expensive', 'Very Expensive'],
    interpret(v) {
      if (v < 6)  return 'Very cheap. Often signals a value opportunity, cyclical trough, or market distress. Check debt levels.'
      if (v < 12) return 'Reasonable. Near broad market average (~12x). Fair entry for quality businesses.'
      if (v < 20) return 'Slightly elevated. Typical for quality growth companies with strong moats.'
      if (v < 30) return 'Expensive. Priced for above-average EBITDA growth. Leaves little room for misses.'
      return 'Very expensive. High multiple compression risk if growth disappoints.'
    },
  },

  priceToBook: {
    name: 'Price / Book',
    what: 'Market price ÷ net asset value per share. More meaningful for asset-heavy industries; less useful for software or IP-heavy businesses.',
    unit: 'x',
    spectrum: [0, 1, 2, 5, 10, 20],
    colors:   ['#f59e0b', '#00ff88', '#4ade80', '#f97316', '#ef4444'],
    labels:   ['Below Book', 'Low Premium', 'Fair', 'High', 'Very High'],
    interpret(v) {
      if (v < 1)  return 'Trading below book value. Rare for a profitable business — check for asset impairments, write-downs, or distress.'
      if (v < 2)  return 'Modest premium. Common for mature, asset-heavy businesses. Conservative valuation.'
      if (v < 5)  return 'Reasonable premium. Reflects brand value and intangible assets above book.'
      if (v < 12) return 'Elevated P/B. Typical for high-ROIC tech and consumer businesses where intangibles dominate. Less meaningful as a standalone metric.'
      return 'Very high. P/B is largely meaningless at this level — the business value is almost entirely intangible (software, data, brand).'
    },
  },

  fcfYield: {
    name: 'FCF Yield',
    what: 'Free Cash Flow ÷ Market Cap. The "real" earnings yield — how much actual cash the business generates per dollar you invest.',
    unit: '%',
    spectrum: [0, 1, 3, 5, 8, 15],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Very Low', 'Low', 'Average', 'Good', 'Excellent'],
    interpret(v) {
      if (v < 0)  return 'Negative FCF yield. The business is burning cash. Monitor liquidity runway.'
      if (v < 1)  return 'Very low. You are paying significantly for future cash flows. Requires strong growth to justify.'
      if (v < 3)  return 'Below average. Common for high-growth companies reinvesting most earnings. Acceptable if growth is high.'
      if (v < 5)  return 'Average. Reasonable cash return. Balanced growth and profitability profile.'
      if (v < 8)  return 'Good. Solid cash generation relative to price — typically a value and quality signal.'
      return 'Excellent. High cash yield. Suggests either deep value or a cash-generative compounder. Verify FCF quality.'
    },
  },

  // ── Profitability ──────────────────────────────────────────────────────────
  grossMarginPct: {
    name: 'Gross Margin',
    what: '(Revenue − COGS) ÷ Revenue. Reflects pricing power and the fundamental economics of the business model.',
    unit: '%',
    spectrum: [0, 20, 40, 55, 70, 90],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Low', 'Below Avg', 'Average', 'Good', 'Exceptional'],
    interpret(v) {
      if (v < 20) return 'Low margin. Typical for commodities, retail, or manufacturing. Thin buffer against cost increases — watch operating leverage.'
      if (v < 40) return 'Moderate. Typical for diversified industrials, hardware, or services with meaningful COGS.'
      if (v < 55) return 'Good. Above average across most industries. Suggests some pricing power.'
      if (v < 70) return 'Strong. Characteristic of high-quality technology, branded consumer goods, and subscription businesses.'
      return 'Exceptional. >70% gross margin is rare — usually pure software, platform, or IP-licensing businesses. Strong structural moat indicator.'
    },
  },

  operatingMargin: {
    name: 'Operating Margin',
    what: 'Operating income ÷ Revenue (before interest & taxes). Measures operational efficiency — how much profit the core business generates.',
    unit: '%',
    spectrum: [-10, 0, 8, 15, 25, 40],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Loss', 'Thin', 'Average', 'Good', 'Exceptional'],
    interpret(v) {
      if (v < 0)  return 'Operating at a loss. Monitor cash burn rate and path to profitability.'
      if (v < 5)  return 'Very thin margins. High sensitivity to any revenue shortfall.'
      if (v < 12) return 'Below average. Room for operational improvement — watch for scale benefits as revenue grows.'
      if (v < 22) return 'Good. Solid operational execution with meaningful profitability.'
      if (v < 35) return 'Strong. Indicates disciplined cost structure and real pricing power.'
      return 'Exceptional. Top-decile operating efficiency — rare outside best-in-class software and platform businesses.'
    },
  },

  netMargin: {
    name: 'Net Margin',
    what: 'Net income ÷ Revenue. The bottom-line profitability after all costs, interest, and taxes.',
    unit: '%',
    spectrum: [-10, 0, 5, 12, 22, 40],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Loss', 'Thin', 'Average', 'Strong', 'Exceptional'],
    interpret(v) {
      if (v < 0)  return 'Net loss. The company is unprofitable on a GAAP basis. Evaluate cash position and FCF separately.'
      if (v < 3)  return 'Very thin. Even small revenue declines can tip this into a loss. High operating leverage risk.'
      if (v < 8)  return 'Below average. Typical for capital-intensive or highly competitive industries.'
      if (v < 15) return 'Average to good. Decent profitability — above most cyclicals and industrials.'
      if (v < 28) return 'Strong. Well above most industries. Reflects real competitive advantages or structural pricing power.'
      return 'Exceptional. Rare at scale — usually only the best software, pharma IP, or financial platform businesses achieve this.'
    },
  },

  revenueGrowthYoY: {
    name: 'Revenue Growth YoY',
    what: 'Year-over-year revenue change. The primary indicator of business momentum and market share trajectory.',
    unit: '%',
    spectrum: [-20, 0, 8, 20, 40, 70],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Declining', 'Flat', 'Slow', 'Strong', 'Exceptional'],
    interpret(v) {
      if (v < -10) return 'Significant revenue decline. Investigate whether this is structural (market share loss) or cyclical (macro/inventory).'
      if (v < 0)   return 'Revenue contraction. Monitor whether this is a trend or a one-quarter blip.'
      if (v < 5)   return 'Low growth. May reflect saturation, macro headwinds, or a maturing business model.'
      if (v < 15)  return 'Moderate. Healthy for a large-cap mature business. Consistent execution.'
      if (v < 30)  return 'Strong. Above broad market average — positive momentum and market share gains.'
      if (v < 60)  return 'Exceptional. Typical of high-growth tech in an expansion cycle. Verify sustainability.'
      return 'Hypergrowth. Rare at meaningful scale — usually early product cycle or off a low base. Critical to watch for deceleration.'
    },
  },

  epsGrowthYoY: {
    name: 'EPS Growth YoY',
    what: 'Year-over-year earnings per share growth. Combines revenue growth with margin expansion or contraction.',
    unit: '%',
    spectrum: [-20, 0, 10, 25, 50, 80],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Declining', 'Flat', 'Moderate', 'Strong', 'Exceptional'],
    interpret(v) {
      if (v < 0)  return 'EPS contraction. May reflect margin pressure, rising costs, dilution, or one-time charges. Check if reversible.'
      if (v < 10) return 'Modest EPS growth. Revenue is growing but earnings aren\'t expanding strongly — watch margins.'
      if (v < 25) return 'Solid. Good operational leverage. EPS growing in line with a healthy business.'
      if (v < 50) return 'Strong. EPS growing materially faster than revenue — margin expansion story intact.'
      return 'Exceptional EPS growth. Verify whether driven by operating leverage or one-time items (tax rate, buybacks).'
    },
  },

  // ── Technical ──────────────────────────────────────────────────────────────
  rsi: {
    name: 'RSI (Relative Strength Index)',
    what: '14-period momentum oscillator (0–100). Measures the speed of recent price moves. >70 = overbought, <30 = oversold.',
    unit: '',
    spectrum: [0, 20, 30, 50, 70, 80, 100],
    colors:   ['#00ff88', '#4ade80', '#71717a', '#f97316', '#ef4444', '#ef4444'],
    labels:   ['Ext. Oversold', 'Oversold', 'Neutral', 'Overbought', 'Ext. Overbought', ''],
    interpret(v) {
      if (v < 20) return 'Extremely oversold. High statistical probability of a short-term bounce. In strong downtrends, can persist — confirm with price action before buying.'
      if (v < 30) return 'Oversold. Classic buy signal in range-bound markets. In strong downtrends, RSI can stay here for extended periods.'
      if (v < 45) return 'Neutral-bearish range. Below 50 suggests recent momentum is with sellers. Not alarming but watch for continuation.'
      if (v < 55) return 'Neutral. Neither overbought nor oversold. Price is in balance — wait for directional breakout.'
      if (v < 70) return 'Neutral-bullish. Above 50 confirms buyers are in control. Healthy in an established uptrend.'
      if (v < 80) return 'Overbought. Price has moved fast — possible short-term pullback or consolidation. Not a sell signal in a strong trend.'
      return 'Extremely overbought. High risk of mean reversion. In parabolic moves, can stay here briefly before sharp corrections.'
    },
  },

  adx: {
    name: 'ADX (Average Directional Index)',
    what: 'Measures trend strength, not direction (0–100). <20 = no trend / choppy. >25 = trend confirmed. >40 = strong trend.',
    unit: '',
    spectrum: [0, 15, 20, 28, 40, 55, 75],
    colors:   ['#52525b', '#f97316', '#f59e0b', '#4ade80', '#00ff88', '#00ff88'],
    labels:   ['No Trend', 'Weak', 'Developing', 'Moderate', 'Strong', 'Very Strong'],
    interpret(v) {
      if (v < 15) return 'No meaningful trend. Price is range-bound or consolidating. Trend-following strategies have no edge here — prefer mean-reversion setups.'
      if (v < 20) return 'Weak trend. Market is potentially transitioning. Wait for ADX to cross 20 before committing to a trend trade.'
      if (v < 28) return 'Trend developing. Structure is forming but not yet high-conviction. Good for early positioning with tight stops.'
      if (v < 40) return 'Moderate trend. Trend-following has a meaningful statistical edge. EMA alignment and momentum are reliable here.'
      if (v < 55) return 'Strong trend. High-conviction directional move. Pullbacks within the trend are buy/sell opportunities.'
      return 'Very strong trend. Unusual reading — typically near climax or exhaustion of a major move. Be cautious about late entries.'
    },
  },

  trendStrength: {
    name: 'Trend Strength',
    what: 'Signa\'s composite trend score (0–1). Combines EMA alignment, momentum, and directional indicators into a single confidence reading.',
    unit: '%',
    spectrum: [0, 0.25, 0.45, 0.65, 0.80, 1.0],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Weak', 'Below Avg', 'Average', 'Good', 'Strong'],
    interpret(v) {
      const p = Math.round(v * 100)
      if (p < 25) return `${p}% — Weak. Multiple trend indicators are diverging or neutral. Choppy price action likely.`
      if (p < 45) return `${p}% — Below average. Some trend structure but not convincing enough for high-conviction positioning.`
      if (p < 65) return `${p}% — Average. Moderate trend in place. Good foundation but watch for strengthening or weakening.`
      if (p < 80) return `${p}% — Good. Most indicators aligned. Favorable environment for trend-following entries.`
      return `${p}% — Strong. High composite confirmation. Consistent directional signals across multiple timeframes and indicators.`
    },
  },

  engineScore: {
    name: 'Engine Score',
    what: 'Signa\'s nightly 30+ ML model consensus (0–100). Aggregates independent models on price, volume, and market structure data.',
    unit: '',
    spectrum: [0, 30, 50, 65, 80, 92, 100],
    colors:   ['#ef4444', '#f97316', '#f59e0b', '#4ade80', '#00ff88', '#00ff88'],
    labels:   ['Bearish', 'Weak', 'Neutral', 'Bullish', 'Strong', 'Max'],
    interpret(v) {
      if (v < 30) return 'Bearish consensus. Majority of nightly models signal downside risk. High-risk environment for long positions.'
      if (v < 50) return 'Weak/neutral. Mixed signals — no strong directional edge from the model pipeline.'
      if (v < 65) return 'Mildly bullish. Slight model consensus to the upside. Can support a watchlist position with tight risk.'
      if (v < 80) return 'Bullish. Strong nightly consensus. Good confluence for long positions alongside positive SEAM fundamentals.'
      if (v < 92) return 'Very bullish. High-conviction signal from 30+ models. Reserve for highest-priority positions.'
      return 'Exceptional — near maximum. Extremely rare. Very high-confidence setup. Act decisively with appropriate position sizing.'
    },
  },

  stageStrength: {
    name: 'Stage Strength',
    what: 'Clarity of the current Wyckoff stage (0–100%). High = the market phase is well-defined and the signal is reliable.',
    unit: '%',
    spectrum: [0, 25, 50, 70, 85, 100],
    colors:   ['#52525b', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['Unclear', 'Weak', 'Moderate', 'Good', 'Clear'],
    interpret(v) {
      if (v < 25) return 'Unclear stage. Price action is ambiguous — between phases or in early accumulation/distribution. Avoid high-conviction positioning.'
      if (v < 50) return 'Weak stage definition. Some structure visible but not confirmed. Trade smaller and manage risk tightly.'
      if (v < 70) return 'Moderate clarity. Stage is identifiable and useful for context, but not high-conviction alone.'
      if (v < 85) return 'Good stage clarity. Wyckoff phase is well-defined — reliable context for trade timing and risk management.'
      return 'Very clear stage. High-confidence Wyckoff reading. Ideal for sizing into positions aligned with the phase direction.'
    },
  },

  flowScore: {
    name: 'Flow Score',
    what: 'Signa\'s composite institutional flow score (0–100). Combines options unusual activity and dark pool prints into a single signal.',
    unit: '',
    spectrum: [0, 25, 45, 60, 75, 100],
    colors:   ['#52525b', '#f97316', '#f59e0b', '#4ade80', '#00ff88'],
    labels:   ['No Flow', 'Low', 'Average', 'Elevated', 'High'],
    interpret(v) {
      if (v < 25) return 'Minimal unusual flow. No significant institutional positioning detected. Flow is not a confluent signal here.'
      if (v < 45) return 'Below average. Some activity but nothing notable. Neutral flow backdrop.'
      if (v < 60) return 'Average institutional flow. Normal activity levels — neither confirming nor contradicting price direction.'
      if (v < 75) return 'Elevated. Unusual options sweeps or dark pool prints detected — worth monitoring for follow-through.'
      return 'High flow score. Significant unusual institutional activity detected. Smart money is positioning — strong confluence signal for the directional thesis.'
    },
  },
}
