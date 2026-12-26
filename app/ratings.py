"""AI Benchmark 的 AA 官方分数快照与独立的历史自测数据。"""
from __future__ import annotations

import json
import logging
import math
import re
from datetime import date
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
RATINGS_FILE = ROOT / "config" / "ratings.yaml"
ARENA_FILE = ROOT / "config" / "arena_ref.yaml"

AA_FILE = ROOT / "config" / "aa_intelligence.json"
AA_SOURCE = "https://artificialanalysis.ai/leaderboards/models"
AA_METRIC = "Artificial Analysis Intelligence Index"


def load_aa() -> dict:
    """只展示已核对的原始分数。快照不可用时不回退到历史评分。"""
    board = {"source": AA_SOURCE, "metric": AA_METRIC, "as_of": "", "models": []}
    try:
        data = json.loads(AA_FILE.read_text(encoding="utf-8"))
        if data["metric"] != AA_METRIC or data["source"] != AA_SOURCE:
            raise ValueError("Wrong score source")
        day = date.fromisoformat(data["as_of"])
        if not isinstance(data["models"], list):
            raise ValueError("Expected a list of AA models")
    except (OSError, KeyError, TypeError, ValueError):
        logging.getLogger(__name__).warning("Invalid or missing AA snapshot")
        return board

    rows = []
    seen = set()
    for item in data["models"]:
        if not isinstance(item, dict):
            continue
        value = item.get("score")
        if type(value) not in (int, float) or not 0 <= value < math.inf:
            continue
        if not all(isinstance(item.get(k), str) and item[k].strip()
                   for k in ("name", "provider", "slug")):
            continue
        slug = item["slug"]
        if not re.fullmatch(r"[a-z0-9-]+", slug) or slug in seen:
            continue
        if item.get("region") not in ("cn", "us") or not isinstance(item.get("setting", ""), str):
            continue
        seen.add(slug)
        rows.append({
            "name": item["name"].strip(), "provider": item["provider"].strip(),
            "slug": slug, "region": item["region"], "score": value,
            "setting": item.get("setting", "").strip(),
        })
    rows.sort(key=lambda row: row["score"], reverse=True)
    rank = 0
    for index, row in enumerate(rows):
        if index == 0 or row["score"] != rows[index - 1]["score"]:
            rank = index + 1
        row["rank"] = rank
    board.update(as_of=day.isoformat(), models=rows)
    return board


def count_all() -> int:
    return len(load_aa()["models"])


# 以下计算仅用于历史自测存档。
# 各大类包含的测试项数量（用于页面标注）
CATEGORY_COUNTS = {"图片": 5, "文字": 3, "高数": 1, "论文": 3}


def _normalize(items: list) -> list[dict]:
    out: list[dict] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        try:
            score = float(item.get("score") or 0)
        except (TypeError, ValueError):
            score = 0.0
        cats: dict[str, float] = {}
        for key, val in (item.get("categories") or {}).items():
            try:
                cats[str(key)] = round(float(val), 1)
            except (TypeError, ValueError):
                continue
        out.append({
            "name": name,
            "provider": str(item.get("provider") or "").strip(),
            "score": round(score, 1),
            "tags": [str(t) for t in (item.get("tags") or []) if str(t).strip()],
            "date": str(item.get("date") or "").strip(),
            "note": str(item.get("note") or "").strip(),
            "region": str(item.get("region") or "").strip().lower(),
            "categories": cats,
        })
    out.sort(key=lambda x: x["score"], reverse=True)
    return out


def _normalize_reference(items: list) -> list[dict]:
    out: list[dict] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        try:
            aes = float(item.get("aesthetic") or 0)
        except (TypeError, ValueError):
            aes = 0.0
        out.append({
            "name": name,
            "provider": str(item.get("provider") or "").strip(),
            "region": str(item.get("region") or "").strip().lower(),
            "score": round(aes * 10, 1),
            "ref": True,
        })
    return out


def load() -> dict:
    if not RATINGS_FILE.exists():
        return {"weighted": [], "plain": [], "reference": []}
    data = yaml.safe_load(RATINGS_FILE.read_text(encoding="utf-8")) or {}
    return {
        "weighted": _normalize(data.get("time_weighted") or []),
        "plain": _normalize(data.get("plain") or []),
        "reference": _normalize_reference(data.get("reference") or []),
    }


def stats(items: list[dict]) -> dict:
    scores = [x["score"] for x in items]
    return {
        "count": len(items),
        "avg": round(sum(scores) / len(scores), 1) if scores else 0,
        "best": max(scores) if scores else 0,
    }


def load_arena() -> dict:
    """ArenaGalleri 外部盲评结果（参考，不参与总分）。"""
    if not ARENA_FILE.exists():
        return {"updatedAt": "", "totals": {}, "rows": []}
    data = yaml.safe_load(ARENA_FILE.read_text(encoding="utf-8")) or {}
    arena = data.get("arena") or {}
    rows = []
    for item in arena.get("rows") or []:
        try:
            rows.append({
                "name": str(item.get("name") or "").strip(),
                "arena": str(item.get("arena") or "").strip(),
                "rank": int(item.get("rank") or 0),
                "score": float(item.get("score") or 0),
                "winRate": float(item.get("winRate") or 0),
                "games": int(item.get("games") or 0),
                "region": str(item.get("region") or "").strip().lower(),
            })
        except (TypeError, ValueError):
            continue
    return {
        "updatedAt": str(arena.get("updatedAt") or ""),
        "totals": arena.get("totals") or {},
        "rows": rows,
    }
