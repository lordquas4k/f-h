"""
Parse all public/analyses/*.md files, extract ---SEAM-DATA--- blocks,
and upsert each stock into src/data/watchlist.json.
"""

import json, re
from pathlib import Path

ROOT      = Path(__file__).parent
ANALYSES  = ROOT / "public" / "analyses"
WATCHLIST = ROOT / "src" / "data" / "watchlist.json"

def parse_seam_block(text):
    m = re.search(r'---SEAM-DATA---(.*?)---END---', text, re.DOTALL)
    if not m:
        return None
    block = m.group(1).strip()
    data = {}
    for line in block.splitlines():
        if ':' in line:
            key, _, val = line.partition(':')
            data[key.strip()] = val.strip()
    return data

def load_watchlist():
    if WATCHLIST.exists():
        return json.loads(WATCHLIST.read_text(encoding='utf-8'))
    return []

def save_watchlist(stocks):
    stocks_sorted = sorted(stocks, key=lambda s: s.get('seam_score') or 0, reverse=True)
    WATCHLIST.write_text(json.dumps(stocks_sorted, indent=2, ensure_ascii=False), encoding='utf-8')

watchlist = load_watchlist()
existing  = {s['ticker'] for s in watchlist}

added = updated = skipped = 0

for md_file in sorted(ANALYSES.glob('*.md')):
    text = md_file.read_text(encoding='utf-8', errors='replace')
    d = parse_seam_block(text)
    if not d:
        print(f"  SKIP (no SEAM block): {md_file.name}")
        skipped += 1
        continue

    ticker = (d.get('ticker') or md_file.stem).upper()

    def flt(k):
        try: return float(d[k]) if k in d and d[k] else None
        except: return None

    score      = flt('score')
    price      = flt('price')
    accum_low  = flt('accum_zone_low')
    accum_high = flt('accum_zone_high')

    if score is not None:
        stance = ('Accumulate' if score >= 8.0 else
                  'Hold'       if score >= 6.5 else
                  'Watch'      if score >= 5.0 else 'Avoid')
    else:
        stance = d.get('stance', 'Hold')

    entry = {
        'ticker':            ticker,
        'company':           d.get('company', ticker),
        'sector':            d.get('sector', 'Other'),
        'seam_score':        round(score, 2) if score is not None else None,
        'conviction':        d.get('conviction', 'Moderate'),
        'stance':            stance,
        'price_at_analysis': price,
        'accum_low':         accum_low,
        'accum_high':        accum_high,
        'date_analysed':     d.get('date', ''),
        'notes_summary':     d.get('notes', ''),
        'analysis_file':     f"{ticker}.md",
    }

    idx = next((i for i, s in enumerate(watchlist) if s['ticker'] == ticker), None)
    if idx is not None:
        watchlist[idx] = entry
        updated += 1
        print(f"  updated: {ticker:6s}  score={score}  stance={stance}")
    else:
        watchlist.append(entry)
        added += 1
        print(f"  added:   {ticker:6s}  score={score}  stance={stance}")

save_watchlist(watchlist)
print(f"\nDone. Added: {added}, Updated: {updated}, Skipped: {skipped}")
print(f"Total in watchlist: {len(watchlist)}")
