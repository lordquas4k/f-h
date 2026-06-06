"""
Fundamentals Hub — Stock Detail
Shows SEAM analysis + Signa live data side-by-side for a selected ticker.
"""

import hashlib
import sys
from pathlib import Path

import pandas as pd
import streamlit as st

sys.path.insert(0, str(Path(__file__).parent.parent))
from utils.seam_loader import load_seam_data, get_ticker, score_to_stance, STANCE_COLORS
from utils import claude_client, signa_client

st.set_page_config(
    page_title="Stock Detail — Fundamentals Hub",
    page_icon="📈",
    layout="wide",
    initial_sidebar_state="expanded",
)

SUMMARIES_DIR = Path(__file__).parent.parent / "cache" / "summaries"


# ── Helpers ───────────────────────────────────────────────────────────────────

def _bust_cache(cache_key: str) -> None:
    p = SUMMARIES_DIR / f"{hashlib.md5(cache_key.encode()).hexdigest()}.json"
    if p.exists():
        p.unlink()


def _render_signa(signa: dict) -> None:
    quote = signa.get("quote")
    if quote and isinstance(quote, dict) and "error" not in quote:
        try:
            price  = quote.get("last") or quote.get("price") or quote.get("close", "—")
            change = quote.get("change_pct") or quote.get("changesPercentage", "")
            volume = quote.get("volume", "")
            c1, c2 = st.columns(2)
            delta = (f"{change:+.2f}%" if isinstance(change, (int, float)) else str(change)) if change else None
            c1.metric("Price", f"${price}" if price != "—" else "—", delta)
            c2.metric("Volume", f"{int(volume):,}" if isinstance(volume, (int, float)) else str(volume))
        except Exception:
            st.json(quote)

    signal = signa.get("signal")
    if signal and "error" not in str(signal):
        st.markdown("**Signal**")
        if isinstance(signal, dict):
            sig_val = (signal.get("signal") or signal.get("direction") or
                       signal.get("bias") or str(signal))
            color = (
                "#7ED957" if "bull" in str(sig_val).lower() else
                "#F56B6B" if "bear" in str(sig_val).lower() else
                "#F5C842"
            )
            st.markdown(
                f'<span style="color:{color};font-weight:700;font-size:1.1em">'
                f'{sig_val}</span>',
                unsafe_allow_html=True,
            )
        else:
            st.write(signal)

    gex = signa.get("gex")
    if gex and isinstance(gex, dict) and "error" not in gex:
        val = gex.get("gex") or gex.get("value") or gex.get("net_gex")
        if val is not None:
            try:
                fval = float(val)
                label = f"${fval/1e9:.2f}B" if abs(fval) > 1e8 else f"${fval:,.0f}"
                st.metric("Net GEX", label)
            except (TypeError, ValueError):
                st.metric("Net GEX", str(val))

    flow = signa.get("flow")
    if flow and isinstance(flow, list) and flow:
        st.markdown("**Notable Flow**")
        try:
            st.dataframe(pd.DataFrame(flow[:8]), use_container_width=True, hide_index=True, height=220)
        except Exception:
            for item in flow[:5]:
                st.write(item)

    dp = signa.get("dark_pool")
    if dp and isinstance(dp, list) and dp:
        st.markdown("**Dark Pool Prints**")
        try:
            st.dataframe(pd.DataFrame(dp[:5]), use_container_width=True, hide_index=True, height=160)
        except Exception:
            for item in dp[:3]:
                st.write(item)

    fund = signa.get("fundamentals")
    if fund and isinstance(fund, dict) and "error" not in fund:
        st.markdown("**Fundamentals (Signa)**")
        keys_of_interest = [
            "pe", "forwardPE", "pegRatio", "revenueGrowth",
            "grossMargins", "operatingMargins", "returnOnEquity",
            "debtToEquity", "marketCap",
        ]
        pairs = {k: v for k, v in fund.items() if k in keys_of_interest and v is not None}
        if pairs:
            st.dataframe(
                pd.DataFrame(list(pairs.items()), columns=["Metric", "Value"]),
                use_container_width=True, hide_index=True, height=180,
            )
        else:
            st.json(fund)


# ── Load SEAM data ────────────────────────────────────────────────────────────
@st.cache_data(ttl=120)
def get_all() -> list[dict]:
    return load_seam_data()

try:
    all_data = get_all()
except FileNotFoundError as e:
    st.error(str(e))
    st.stop()

# ── Sidebar ───────────────────────────────────────────────────────────────────
with st.sidebar:
    st.title("📈 Stock Detail")
    st.divider()

    all_tickers = [r["ticker"] for r in all_data]
    default_ticker = st.session_state.get("detail_ticker", all_tickers[0])
    default_idx = all_tickers.index(default_ticker) if default_ticker in all_tickers else 0

    selected_ticker = st.selectbox("Ticker", all_tickers, index=default_idx)
    st.session_state["detail_ticker"] = selected_ticker

    st.divider()
    if st.button("← Back to Watchlist", use_container_width=True):
        st.switch_page("app.py")

rec = get_ticker(all_data, selected_ticker)
if not rec:
    st.error(f"No analysis found for {selected_ticker}")
    st.stop()

stance = score_to_stance(rec["score"] or 0)
colors = STANCE_COLORS[stance]
low    = rec.get("accum_zone_low")
high   = rec.get("accum_zone_high")
zone   = f"${low:.0f} – ${high:.0f}" if low and high else "—"

# ── Header ────────────────────────────────────────────────────────────────────
st.markdown(f"## {rec['ticker']} — {rec.get('company', '')}")
st.caption(f"{rec.get('sector', '')}  ·  Analysis date: {rec.get('date', '')}")

st.markdown(
    f'<span style="background:{colors["badge"]};color:{colors["text"]};'
    f'padding:4px 14px;border-radius:12px;font-weight:700;margin-right:8px">{stance}</span>'
    f'<span style="background:#2A2A2A;color:#CCC;padding:4px 12px;border-radius:12px;margin-right:8px">'
    f'Score: <b>{rec["score"]:.2f}</b></span>'
    f'<span style="background:#2A2A2A;color:#CCC;padding:4px 12px;border-radius:12px;margin-right:8px">'
    f'{rec.get("conviction","")}</span>'
    f'<span style="background:#2A2A2A;color:#CCC;padding:4px 12px;border-radius:12px">'
    f'Accum zone: {zone}</span>',
    unsafe_allow_html=True,
)
st.caption(f"_{rec.get('notes', '')}_")
st.divider()

# ── Two-column layout ─────────────────────────────────────────────────────────
left, right = st.columns([3, 2], gap="large")

# ════ LEFT — AI Brief ════
with left:
    st.subheader("AI Brief")
    brief_key     = f"brief_{rec['ticker']}_{rec['date']}"
    brief_cache_k = f"{rec['ticker']}_{rec['date']}_BRIEF"

    if brief_key not in st.session_state:
        st.session_state[brief_key] = None

    if st.session_state[brief_key] is None:
        if st.button("Generate AI Brief", type="primary"):
            with st.spinner("Generating…"):
                st.session_state[brief_key] = claude_client.get_full_brief(
                    rec["ticker"], rec["date"], rec["full_text"]
                )
            st.rerun()
    else:
        st.markdown(st.session_state[brief_key])
        if st.button("↺ Regenerate"):
            _bust_cache(brief_cache_k)
            st.session_state[brief_key] = None
            st.rerun()

# ════ RIGHT — Signa ════
with right:
    st.subheader("Signa Live")
    signa_key = f"signa_{rec['ticker']}"

    if signa_key not in st.session_state:
        st.session_state[signa_key] = None

    if st.session_state[signa_key] is None:
        if st.button("Load Signa Data", type="secondary"):
            with st.spinner("Fetching Signa data…"):
                st.session_state[signa_key] = {
                    "quote":        signa_client.get_quote(rec["ticker"]),
                    "signal":       signa_client.get_signal(rec["ticker"]),
                    "gex":          signa_client.get_gex(rec["ticker"]),
                    "flow":         signa_client.get_curated_flow(rec["ticker"]),
                    "dark_pool":    signa_client.get_dark_pool(rec["ticker"]),
                    "fundamentals": signa_client.get_fundamentals(rec["ticker"]),
                }
            st.rerun()
    else:
        _render_signa(st.session_state[signa_key])
        if st.button("↺ Refresh Signa"):
            st.session_state[signa_key] = None
            st.rerun()

st.divider()

# ── SEAM Sections ─────────────────────────────────────────────────────────────
st.subheader("SEAM Analysis — Full Sections")

sections = rec.get("sections", {})
if not sections:
    st.warning("No parsed sections found.")
else:
    for section_name, body in sections.items():
        with st.expander(f"**{section_name}**", expanded=False):
            sec_state_key  = f"sec_{rec['ticker']}_{rec['date']}_{section_name}"
            sec_cache_key  = f"{rec['ticker']}_{rec['date']}_{section_name}"

            if sec_state_key not in st.session_state:
                st.session_state[sec_state_key] = None

            if st.session_state[sec_state_key] is None:
                if st.button("AI Summary", key=f"btn_{sec_state_key}"):
                    with st.spinner("Summarising section…"):
                        st.session_state[sec_state_key] = claude_client.get_section_brief(
                            rec["ticker"], rec["date"], section_name, body
                        )
                    st.rerun()
            else:
                st.info(st.session_state[sec_state_key])
                if st.button("↺ Redo", key=f"redo_{sec_state_key}"):
                    _bust_cache(sec_cache_key)
                    st.session_state[sec_state_key] = None
                    st.rerun()
                st.markdown("---")

            st.markdown(body)
