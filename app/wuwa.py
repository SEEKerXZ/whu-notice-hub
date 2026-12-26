"""鸣潮国服日历。只发布经过整理的日期，官网新闻单独只读展示。"""
from __future__ import annotations

import json
import os
import re
import tempfile
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path

from .snapshots import revision

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "config" / "wuwa.json"
NEWS = ROOT / "data" / "wuwa-news.json"
MENU = "https://media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/zh/MainMenu.json"
DETAIL = "https://mc.kurogames.com/main/news/detail/"
CN = timezone(timedelta(hours=8))
UTC = timezone.utc
KINDS = {"banner", "event", "reward", "story", "challenge"}


def _instant(value):
    return int(datetime.strptime(value, "%Y-%m-%d %H:%M").replace(tzinfo=CN).timestamp() * 1000)


@lru_cache(maxsize=4)
def _snapshot(path: Path, stamp: tuple) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    seen = set()
    for item in data["events"]:
        key = item["id"]
        if key in seen or not re.fullmatch(r"[a-z0-9-]{1,48}", key) or item["kind"] not in KINDS:
            raise ValueError(f"Invalid calendar entry: {key}")
        seen.add(key)
        # The calendar includes the final published minute, like 09:59.
        # A post-maintenance start is only a date marker, never a promised time.
        item["afterUpdate"] = item["from"] == "update"
        item["start"] = _instant(data["date"] + " 00:00" if item["afterUpdate"] else item["from"])
        item["end"] = _instant(item["until"]) + 59_999 if item.get("until") else None
        if item["end"] is not None and (item["start"] > item["end"] or item.get("permanent")):
            raise ValueError(f"Check calendar interval: {key}")
        item["source"] = data["sources"][item.get("ref", "official")]
    return data


def _news_rows(records):
    rows = {}
    for r in records:
        if not isinstance(r, dict):
            continue
        key = r.get("articleId")
        title = r.get("articleTitle")
        start = r.get("startTime")
        if type(key) is not int or not (0 < key < 1_000_000_000):
            continue
        if not isinstance(title, str) or not 2 <= len(title) <= 120 or any(c in title for c in "<>\n\r"):
            continue
        try:
            opened = datetime.strptime(start, "%Y-%m-%d %H:%M:%S").replace(tzinfo=CN)
        except (TypeError, ValueError):
            continue
        if opened > datetime.now(CN):
            continue
        rows[key] = {"articleId": key, "articleTitle": title.strip(), "startTime": start}
    return sorted(rows.values(), key=lambda r: r["startTime"], reverse=True)[:10]


def refresh_news():
    """One bounded public request after an existing full crawl. Never render remote HTML."""
    import httpx
    with httpx.stream("GET", MENU, headers={"User-Agent": "Wave-Calendar/1.0 (+https://seekplace.cn/wuwa)"},
                      follow_redirects=False, timeout=6, trust_env=False) as response:
        response.raise_for_status()
        data = bytearray()
        for part in response.iter_bytes(32768):
            if len(data) + len(part) > 2_000_000:
                raise ValueError("Oversized menu")
            data.extend(part)
    rows = _news_rows(json.loads(data)["article"])
    if not rows:
        raise ValueError("No valid official articles")
    when = datetime.now(CN).strftime("%Y-%m-%d %H:%M")
    # Never replace a fresh snapshot with an older mirror.
    existing = _read_news().get("rows", [])
    if existing and rows[0]["startTime"] < existing[0]["startTime"]:
        raise ValueError("Older official feed")
    payload = json.dumps({"checked": when, "rows": rows}, ensure_ascii=False)
    with tempfile.NamedTemporaryFile(dir=NEWS.parent, mode="w", encoding="utf-8", delete=False) as fh:
        fh.write(payload)
        fh.flush()
        os.fsync(fh.fileno())
    try:
        os.replace(fh.name, NEWS)
    finally:
        Path(fh.name).unlink(missing_ok=True)
    return len(rows)


def _read_news():
    try:
        if NEWS.is_symlink() or NEWS.stat().st_size > 64000:
            return {}
        stored = json.loads(NEWS.read_text(encoding="utf-8"))
        checked = datetime.strptime(stored["checked"], "%Y-%m-%d %H:%M")
        return {"checked": checked.strftime("%m/%d %H:%M"), "rows": _news_rows(stored["rows"])}
    except (OSError, ValueError, TypeError, KeyError):
        return {}


def calendar():
    result = dict(_snapshot(FILE, revision(FILE.stat())))
    news = _read_news()
    result["news"] = news.get("rows") or result["headlines"]
    result["checked"] = news.get("checked", "")
    return result


def _escape(s: str) -> str:
    return (s.replace("\\", "\\\\").replace("\r\n", "\n").replace("\r", "\n")
            .replace("\n", "\\n").replace(",", "\\,").replace(";", "\\;"))


def _fold(line: str) -> str:
    result = []
    size = 0
    for ch in line:
        width = len(ch.encode("utf-8"))
        if size + width > 75:
            result.append("\r\n ")
            size = 1
        result.append(ch)
        size += width
    return "".join(result)


def _utc(ms: int) -> str:
    return datetime.fromtimestamp(ms / 1000, UTC).strftime("%Y%m%dT%H%M%SZ")


def icalendar(ids: str = "") -> bytes:
    """RFC 5545 export with no automatic reminders or account identifiers."""
    data = _snapshot(FILE, revision(FILE.stat()))
    selected = set(ids.split(",")) if ids else set()
    events = [e for e in data["events"] if e["end"] is not None and (not selected or e["id"] in selected)]
    if not events or (selected and len(events) != len(selected)):
        raise ValueError("No dated entries")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//seekplace.cn//Wave Calendar//ZH",
             "CALSCALE:GREGORIAN", "X-WR-CALNAME:鸣潮日历"]
    updated = _utc(_instant(data["verified"]))
    for event in events:
        # A date-only launch may depend on maintenance. Export a deadline
        # marker for it, not a fictional midnight opening.
        deadline = event["end"] + 1
        marker = event["afterUpdate"] or event.get("dateOnly")
        start = max(event["start"], deadline - 900000) if marker else event["start"]
        suffix = " · 截止前 15 分钟" if marker else ""
        description = event["subtitle"] + "\n国服时间 " + event["until"] + " 截止"
        lines.extend(["BEGIN:VEVENT", f"UID:wuwa-{event['id']}@seekplace.cn", "DTSTAMP:" + updated,
                      "DTSTART:" + _utc(start), "DTEND:" + _utc(deadline), "TRANSP:TRANSPARENT",
                      "SUMMARY:" + _escape("鸣潮 · " + event["title"] + suffix),
                      "DESCRIPTION:" + _escape(description),
                      "URL:" + event["source"], "END:VEVENT"])
    lines.append("END:VCALENDAR")
    return ("\r\n".join(_fold(line) for line in lines) + "\r\n").encode("utf-8")
