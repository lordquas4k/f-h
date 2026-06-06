"""
Trading Hub — Stock Importer
Scans inbox/ for .docx SEAM analyses, extracts structured data,
and adds each stock to src/data/watchlist.json + public/analyses/.

Usage:
    python import_stock.py                   # process all docs in inbox/
    python import_stock.py path/to/AAPL.docx # process a single file

Processed docs are moved to inbox/done/.
"""

import json
import re
import sys
import shutil
from datetime import datetime
from pathlib import Path

ROOT        = Path(__file__).parent
INBOX       = ROOT / "inbox"
INBOX_DONE  = ROOT / "inbox" / "done"
ANALYSES    = ROOT / "public" / "analyses"
WATCHLIST   = ROOT / "src" / "data" / "watchlist.json"


# ── Extraction (ported from extract_docx.py) ──────────────────────────────────

def find_company_header(paragraphs):
    for p in paragraphs:
        m = re.match(r'^(.+?)\s*\(([A-Z]{1,6})\)\s*$', p)
        if m:
            return m.group(1).strip(), m.group(2)
        m = re.match(r'^(.+?)\s*\(([A-Z]{2,6}):\s*([A-Z]{1,6})', p)
        if m:
            return m.group(1).strip(), m.group(3)
    return None, None


def extract_price(text):
    m = re.search(r'[Pp]rice[:\s]*[~]?\s*\$?\s*([\d,.]+)', text)
    if m:
        return float(m.group(1).replace(',', ''))
    for m in re.finditer(r'~\s*\$\s*([\d,.]+)', text):
        following = text[m.end(): m.end() + 3].strip()
        if not re.match(r'^[BTKMbtkm]', following):
            return float(m.group(1).replace(',', ''))
    return None


def extract_seam_data(filepath):
    from docx import Document
    doc = Document(filepath)
    paragraphs = [p.text.strip() for p in doc.paragraphs]

    company, ticker = find_company_header(paragraphs)
    if not ticker:
        ticker = Path(filepath).stem.upper()
    if not company:
        company = ticker

    metadata_line = next(
        (p for p in paragraphs if '|' in p and
         any(kw in p for kw in ['Market Cap', 'Price', 'Sector', 'Date', 'Cap'])),
        ''
    )

    price_raw = extract_price(metadata_line)
    price = int(round(price_raw)) if price_raw is not None else None

    date = datetime.today().strftime('%Y-%m-%d')
    date_match = re.search(
        r'(January|February|March|April|May|June|July|August|'
        r'September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})',
        metadata_line,
    )
    if date_match:
        date = datetime.strptime(
            f"{date_match.group(1)} {date_match.group(2)} {date_match.group(3)}",
            '%B %d %Y'
        ).strftime('%Y-%m-%d')

    sector_part = metadata_line.split('|')[0].strip()
    sector_part = re.sub(r'^Sector:\s*', '', sector_part, flags=re.IGNORECASE)
    sector = sector_part.split('/')[0].strip(' -–')
    sector = re.sub(r'[~\$\d.]+\s*[TB]?\s*Market.*', '', sector, flags=re.IGNORECASE).strip(' -–')
    if not sector:
        sector = 'Other'

    score = None
    valuation_zones = {}

    for table in doc.tables:
        rows = [[c.text.strip() for c in row.cells] for row in table.rows]
        for row in rows:
            if len(row) >= 2 and 'Composite' in row[0]:
                scale = 5 if ('/ 5' in row[1] or '/5' in row[1]) else 10
                m = re.search(r'([\d.]+)', row[1])
                if m:
                    score = float(m.group(1)) * (10 / scale)
            for zone in ['Undervalued', 'Cheap', 'Fair Value']:
                if len(row) >= 2 and zone in row[0]:
                    m = re.search(r'\$?([\d,]+)\s*[–\-~]+\s*\$?([\d,]+)', row[1])
                    if m:
                        lo = int(m.group(1).replace(',', ''))
                        hi = int(m.group(2).replace(',', ''))
                        valuation_zones[zone] = (min(lo, hi), max(lo, hi))
                    else:
                        m2 = re.search(r'\$?([\d,]+)', row[1])
                        if m2:
                            v = int(m2.group(1).replace(',', ''))
                            valuation_zones[zone] = (v, v)

    text = '\n'.join(paragraphs)
    idx = text.find('Step 8')
    step8 = text[idx: idx + 1500] if idx >= 0 else ''

    m = re.search(r'Conviction Level:\s*(.+?)(?:\s+Conviction\s+Investment)', step8)
    conviction = m.group(1).strip() if m else 'High'

    if score is not None:
        stance = ('Accumulate' if score >= 8.0 else
                  'Hold'       if score >= 6.5 else
                  'Watch'      if score >= 5.0 else 'Avoid')
    else:
        stance = 'Hold'

    cheap = valuation_zones.get('Cheap')
    fv    = valuation_zones.get('Fair Value')
    uv    = valuation_zones.get('Undervalued')
    accum_low  = (cheap or uv or (price, price))[0] if (cheap or uv) else price
    accum_high = (fv or cheap or (price, price))[1]  if (fv or cheap) else price
    if accum_low and accum_high and accum_low > accum_high:
        accum_low, accum_high = accum_high, accum_low

    m = re.search(r'Investment Stance:\s*(.+?)(?:\n\n|\nStep 9|\Z)', step8, re.DOTALL)
    notes = ''
    if m:
        notes = re.sub(r'\s+', ' ', m.group(1)).strip()
        if len(notes) > 200:
            notes = notes[:200].rsplit(' ', 1)[0]

    full_text = '\n'.join(p.text for p in doc.paragraphs)

    return dict(
        ticker=ticker.upper(),
        company=company,
        sector=sector,
        seam_score=round(score, 2) if score is not None else None,
        conviction=conviction,
        stance=stance,
        price_at_analysis=float(price) if price else None,
        accum_low=float(accum_low)  if accum_low  else None,
        accum_high=float(accum_high) if accum_high else None,
        date_analysed=date,
        notes_summary=notes,
        analysis_file=f"{ticker.upper()}.md",
        full_text=full_text,
    )


# ── Watchlist update ──────────────────────────────────────────────────────────

def load_watchlist():
    if WATCHLIST.exists():
        return json.loads(WATCHLIST.read_text(encoding='utf-8'))
    return []


def save_watchlist(stocks):
    stocks_sorted = sorted(stocks, key=lambda s: s.get('seam_score') or 0, reverse=True)
    WATCHLIST.write_text(
        json.dumps(stocks_sorted, indent=2, ensure_ascii=False),
        encoding='utf-8'
    )


def upsert_stock(data):
    """Add or replace stock in watchlist.json (keyed by ticker)."""
    watchlist = load_watchlist()
    entry = {k: v for k, v in data.items() if k != 'full_text'}
    existing_idx = next((i for i, s in enumerate(watchlist) if s['ticker'] == data['ticker']), None)
    if existing_idx is not None:
        watchlist[existing_idx] = entry
        action = 'updated'
    else:
        watchlist.append(entry)
        action = 'added'
    save_watchlist(watchlist)
    return action


# ── Process a single docx ─────────────────────────────────────────────────────

def process_file(docx_path: Path):
    docx_path = Path(docx_path)
    print(f"\nProcessing: {docx_path.name}")

    try:
        data = extract_seam_data(docx_path)
    except Exception as e:
        print(f"  ERROR extracting: {e}")
        return False

    ticker = data['ticker']
    print(f"  Ticker:     {ticker}")
    print(f"  Company:    {data['company']}")
    print(f"  Score:      {data['seam_score']}")
    print(f"  Stance:     {data['stance']}")
    print(f"  Accum zone: ${data['accum_low']} – ${data['accum_high']}")
    print(f"  Date:       {data['date_analysed']}")

    # Write analysis markdown
    ANALYSES.mkdir(parents=True, exist_ok=True)
    md_path = ANALYSES / f"{ticker}.md"
    md_path.write_text(data['full_text'], encoding='utf-8')
    print(f"  Wrote:      public/analyses/{ticker}.md")

    # Update watchlist
    action = upsert_stock(data)
    print(f"  Watchlist:  {ticker} {action} in src/data/watchlist.json")

    # Move to done/
    INBOX_DONE.mkdir(parents=True, exist_ok=True)
    dest = INBOX_DONE / docx_path.name
    if dest.exists():
        dest.unlink()
    shutil.move(str(docx_path), str(dest))
    print(f"  Moved to:   inbox/done/{docx_path.name}")

    return True


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    if len(sys.argv) > 1:
        # Single file mode
        files = [Path(sys.argv[1])]
    else:
        # Scan inbox/ for all .docx
        files = sorted(INBOX.glob('*.docx'))
        if not files:
            print("No .docx files found in inbox/")
            print(f"Drop your SEAM Word docs into:  {INBOX}")
            return

    ok = fail = 0
    for f in files:
        if process_file(f):
            ok += 1
        else:
            fail += 1

    print(f"\nDone: {ok} imported, {fail} failed.")
    if ok:
        print("The Trading Hub will update automatically (Vite HMR).")


if __name__ == '__main__':
    main()
