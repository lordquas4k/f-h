"""
Fundamentals Hub — Watchlist (home page)
"""

import sys
from pathlib import Path

import pandas as pd
import streamlit as st

sys.path.insert(0, str(Path(__file__).parent))
from utils.seam_loader import load_seam_data, score_to_stance, STANCE_COLORS

st.set_page_config(
    page_title="Fundamentals Hub",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ── Load data ─────────────────────────────────────────────────────────────────
@st.cache_data(ttl=120)
def get_data() -> list[dict]:
    return load_seam_data()

try:
    data = get_data()
except FileNotFoundError as e:
    st.error(str(e))
    st.stop()

# ── Sidebar ───────────────────────────────────────────────────────────────────
with st.sidebar:
    st.title("📊 Fundamentals Hub")
    st.caption("SEAM + Signa")
    st.divider()

    search = st.text_input("🔍 Ticker / company", "").upper().strip()

    tiers = st.multiselect(
        "Tier",
        ["Accumulate", "Hold", "Watch", "Avoid"],
        default=["Accumulate", "Hold", "Watch", "Avoid"],
    )

    all_sectors = sorted({r.get("sector", "") for r in data if r.get("sector")})
    sectors = st.multiselect("Sector", all_sectors, default=all_sectors)

    st.divider()
    st.caption(f"{len(data)} total analyses")

# ── Filter ────────────────────────────────────────────────────────────────────
filtered = [
    r for r in data
    if score_to_stance(r["score"] or 0) in tiers
    and r.get("sector", "") in sectors
    and (
        not search
        or search in r["ticker"]
        or search in r.get("company", "").upper()
    )
]

# ── KPI row ───────────────────────────────────────────────────────────────────
st.title("Watchlist")

c1, c2, c3, c4, c5 = st.columns(5)
c1.metric("Showing", len(filtered))
c2.metric("🟢 Accumulate", sum(1 for r in filtered if score_to_stance(r["score"] or 0) == "Accumulate"))
c3.metric("🔵 Hold",        sum(1 for r in filtered if score_to_stance(r["score"] or 0) == "Hold"))
c4.metric("🟡 Watch",       sum(1 for r in filtered if score_to_stance(r["score"] or 0) == "Watch"))
c5.metric("🔴 Avoid",       sum(1 for r in filtered if score_to_stance(r["score"] or 0) == "Avoid"))

st.divider()

# ── Navigate to detail ────────────────────────────────────────────────────────
nav_col, btn_col = st.columns([3, 1])
with nav_col:
    ticker_options = [r["ticker"] for r in filtered]
    chosen = st.selectbox(
        "Open stock detail",
        options=[""] + ticker_options,
        format_func=lambda t: t if t else "Select a ticker…",
        label_visibility="collapsed",
    )
with btn_col:
    if chosen and st.button("Open Detail →", type="primary", use_container_width=True):
        st.session_state["detail_ticker"] = chosen
        st.switch_page("pages/1_Stock_Detail.py")

st.divider()

# ── Build table ───────────────────────────────────────────────────────────────
rows = []
for r in filtered:
    stance = score_to_stance(r["score"] or 0)
    low    = r.get("accum_zone_low")
    high   = r.get("accum_zone_high")
    zone   = f"${low:.0f}–${high:.0f}" if low and high else "—"
    rows.append({
        "Ticker":     r["ticker"],
        "Company":    r.get("company", ""),
        "Sector":     r.get("sector", ""),
        "Score":      r.get("score"),
        "Stance":     stance,
        "Conviction": r.get("conviction", ""),
        "Price":      f"${r['price']:.0f}" if r.get("price") else "—",
        "Accum Zone": zone,
        "Date":       r.get("date", ""),
        "Notes":      r.get("notes", ""),
    })

df = pd.DataFrame(rows)

if df.empty:
    st.info("No stocks match the current filters.")
else:
    st.dataframe(
        df,
        use_container_width=True,
        hide_index=True,
        height=min(60 + len(df) * 36, 900),
        column_config={
            "Ticker":     st.column_config.TextColumn("Ticker",     width=80),
            "Company":    st.column_config.TextColumn("Company",    width=200),
            "Sector":     st.column_config.TextColumn("Sector",     width=160),
            "Score":      st.column_config.NumberColumn("Score",    format="%.2f", width=70),
            "Stance":     st.column_config.TextColumn("Stance",     width=110),
            "Conviction": st.column_config.TextColumn("Conviction", width=110),
            "Price":      st.column_config.TextColumn("Price",      width=75),
            "Accum Zone": st.column_config.TextColumn("Accum Zone", width=110),
            "Date":       st.column_config.TextColumn("Date",       width=100),
            "Notes":      st.column_config.TextColumn("Notes",      width=400),
        },
    )
