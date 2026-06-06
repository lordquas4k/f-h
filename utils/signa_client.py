"""
Signa API client.
Calls the Signa MCP HTTP endpoint (https://app.getsigna.ai/mcp) directly.
API key is read from: SIGNA_API_KEY env var → ~/.claude/.mcp.json fallback.
"""

import json
import os
from pathlib import Path

import requests

MCP_URL = "https://app.getsigna.ai/mcp"
_REQUEST_ID = 0


def _next_id() -> int:
    global _REQUEST_ID
    _REQUEST_ID += 1
    return _REQUEST_ID


def _get_api_key() -> str | None:
    key = os.environ.get("SIGNA_API_KEY")
    if key:
        return key
    mcp_cfg = Path.home() / ".claude" / ".mcp.json"
    if mcp_cfg.exists():
        try:
            cfg = json.loads(mcp_cfg.read_text(encoding="utf-8"))
            auth = cfg.get("mcpServers", {}).get("signa", {}).get("headers", {}).get("Authorization", "")
            if auth.startswith("Bearer "):
                return auth[7:]
        except Exception:
            pass
    return None


def _call(tool: str, args: dict) -> dict | list | None:
    api_key = _get_api_key()
    if not api_key:
        return {"error": "No Signa API key found"}

    payload = {
        "jsonrpc": "2.0",
        "method": "tools/call",
        "params": {"name": tool, "arguments": args},
        "id": _next_id(),
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }
    try:
        r = requests.post(MCP_URL, json=payload, headers=headers, timeout=12)
        r.raise_for_status()

        content_type = r.headers.get("Content-Type", "")

        # SSE response
        if "text/event-stream" in content_type:
            result = None
            for line in r.text.splitlines():
                if line.startswith("data: "):
                    try:
                        result = json.loads(line[6:])
                    except json.JSONDecodeError:
                        pass
            data = result
        else:
            data = r.json()

        if not data:
            return None

        # Unwrap MCP result envelope: result.content[0].text
        rpc_result = data.get("result", data)
        content = rpc_result.get("content", [])
        if content and isinstance(content, list):
            text = content[0].get("text", "")
            try:
                return json.loads(text)
            except (json.JSONDecodeError, TypeError):
                return text
        return rpc_result

    except requests.RequestException as e:
        return {"error": str(e)}


# ── Public helpers ────────────────────────────────────────────────────────────

def get_quote(symbol: str) -> dict | None:
    return _call("get_quote", {"ticker": symbol})


def get_signal(symbol: str) -> dict | None:
    return _call("get_signal", {"sym": symbol})


def get_options_flow(symbol: str, limit: int = 10) -> list | None:
    return _call("get_options_flow", {"ticker": symbol, "limit": limit})


def get_dark_pool(symbol: str, limit: int = 5) -> list | None:
    return _call("get_dark_pool", {"ticker": symbol, "limit": limit})


def get_gex(symbol: str) -> dict | None:
    return _call("get_gex", {"symbol": symbol})


def get_fundamentals(symbol: str) -> dict | None:
    return _call("get_fundamentals", {"ticker": symbol})


def get_curated_flow(symbol: str) -> list | None:
    return _call("get_curated_flow", {"symbol": symbol})
