import json
from pathlib import Path

SEAM_DATA_PATH = (
    Path(__file__).parent.parent.parent
    / "ai-analysis-watchlist"
    / "seam_data.json"
)


def load_seam_data() -> list[dict]:
    if not SEAM_DATA_PATH.exists():
        raise FileNotFoundError(
            f"seam_data.json not found at {SEAM_DATA_PATH}.\n"
            "Run: python seam_export.py  in the ai-analysis-watchlist folder."
        )
    with open(SEAM_DATA_PATH, encoding="utf-8") as f:
        return json.load(f)


def get_ticker(data: list[dict], ticker: str) -> dict | None:
    return next((r for r in data if r["ticker"] == ticker.upper()), None)


def score_to_stance(score: float) -> str:
    if score >= 8.0:
        return "Accumulate"
    if score >= 6.5:
        return "Hold"
    if score >= 5.0:
        return "Watch"
    return "Avoid"


STANCE_COLORS = {
    "Accumulate": {"bg": "#1A3A0A", "text": "#7ED957", "badge": "#27500A"},
    "Hold":       {"bg": "#0A1E3A", "text": "#5BA3F5", "badge": "#0C447C"},
    "Watch":      {"bg": "#3A2A0A", "text": "#F5C842", "badge": "#854F0B"},
    "Avoid":      {"bg": "#3A0A0A", "text": "#F56B6B", "badge": "#A32D2D"},
}
