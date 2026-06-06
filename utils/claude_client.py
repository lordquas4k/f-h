"""
Claude client — calls the local `claude` CLI via subprocess.
Uses the same OAuth credentials as your running Claude Code session.
No separate API key required.
Summaries are disk-cached by ticker+date and never re-generated unless busted.
"""

import hashlib
import json
import subprocess
from pathlib import Path

SUMMARIES_DIR = Path(__file__).parent.parent / "cache" / "summaries"
SUMMARIES_DIR.mkdir(parents=True, exist_ok=True)

CLAUDE_MODEL = "claude-sonnet-4-6"


def _cache_path(key: str) -> Path:
    h = hashlib.md5(key.encode()).hexdigest()
    return SUMMARIES_DIR / f"{h}.json"


def _read_cache(key: str) -> str | None:
    p = _cache_path(key)
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))["text"]
    return None


def _write_cache(key: str, text: str) -> None:
    _cache_path(key).write_text(
        json.dumps({"text": text}), encoding="utf-8"
    )


def _ask(prompt: str) -> str:
    result = subprocess.run(
        ["claude", "--print", "--model", CLAUDE_MODEL],
        input=prompt,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=60,
    )
    if result.returncode != 0:
        raise RuntimeError(f"claude CLI error: {result.stderr.strip()}")
    return result.stdout.strip()


def get_full_brief(ticker: str, date: str, full_text: str) -> str:
    key = f"{ticker}_{date}_BRIEF"
    cached = _read_cache(key)
    if cached:
        return cached

    prompt = f"""You are a senior equity analyst. Produce a concise investment brief for {ticker} from the SEAM analysis below.

Format exactly like this (use markdown bold for labels):

**One-liner:** [ticker + 15-word thesis]

**Bull in brief:** [2-3 sentences on core upside]

**Bear in brief:** [2-3 sentences on key risks]

**Entry framework:** [1-2 sentences on when/where to buy]

**Watch for:**
- [invalidation trigger 1]
- [invalidation trigger 2]
- [invalidation trigger 3]

Use only the provided analysis — no outside knowledge.

--- ANALYSIS ---
{full_text[:8000]}"""

    text = _ask(prompt)
    _write_cache(key, text)
    return text


def get_section_brief(ticker: str, date: str, section_name: str, content: str) -> str:
    key = f"{ticker}_{date}_{section_name}"
    cached = _read_cache(key)
    if cached:
        return cached

    prompt = f"""You are a senior equity analyst. From this SEAM section for {ticker}, extract:

**Key insight:** [1-2 sentences — the most important takeaway]
**Highest EV fact:** [one sentence — the single data point or conclusion worth remembering most]

Section: {section_name}
---
{content[:3000]}"""

    text = _ask(prompt)
    _write_cache(key, text)
    return text
