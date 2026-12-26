"""手机芯片公开跑分与现行能效曲线快照。"""
from __future__ import annotations

from pathlib import Path

from .snapshots import read_yaml

ROOT = Path(__file__).resolve().parent.parent
SOCS_FILE = ROOT / "config" / "socs.yaml"
CURVES_FILE = ROOT / "config" / "soc_curves.yaml"
NAME_ALIASES = {"A16 Bionic": "A16"}
METRICS = (
    ("overall", "综合性能"),
    ("cpu", "CPU 性能"),
    ("gpu", "GPU 性能"),
    ("efficiency", "CPU 能效"),
)
VENDOR_GROUPS = {
    "高通": "qualcomm",
    "联发科": "mediatek",
    "苹果": "apple",
}
LEGACY_DETAILS = {
    "overall": (
        "CPU 权重 70%，GPU 权重 30%；不包含功耗、AI、ISP 和基带性能。",
        "https://socpk.com/chart/chip-overall",
    ),
    "cpu": (
        "单核权重 30%，多核权重 70%。",
        "https://socpk.com/chart/chip-cpu",
    ),
    "gpu": (
        "峰值性能与持续性能各占 50%，持续成绩会受到过热降频影响。",
        "https://socpk.com/chart/chip-gpu",
    ),
    "efficiency": (
        "取 3W–5W 功耗段的多核性能计算能效；未收录不代表 0 分。",
        "https://socpk.com/chart/chip-cpu-efficiency",
    ),
}


def _score(value: object) -> float | None:
    if value is None or value == "":
        return None
    try:
        return round(float(value), 1)
    except (TypeError, ValueError):
        return None


def _normalize(items: list) -> list[dict]:
    out: list[dict] = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        provider = str(item.get("provider") or "").strip()
        raw_scores = item.get("scores") or {}
        scores = {key: _score(raw_scores.get(key)) for key, _label in METRICS}
        if not any(score is not None for score in scores.values()):
            continue
        out.append({
            "name": name,
            "provider": provider,
            "vendor": VENDOR_GROUPS.get(provider, "other"),
            "note": str(item.get("note") or "").strip(),
            "scores": scores,
        })
    out.sort(key=lambda item: item["scores"]["overall"] or -1, reverse=True)
    return out


def load() -> dict:
    if not SOCS_FILE.exists():
        return {"updated": "", "source": {}, "versions": {}, "items": []}
    data = read_yaml(SOCS_FILE)
    return {
        "updated": str(data.get("updated") or ""),
        "source": data.get("source") or {},
        "versions": data.get("versions") or {},
        "items": _normalize(data.get("chips") or []),
    }


def leaderboard(items: list[dict], metric: str) -> list[dict]:
    rows = []
    for item in items:
        score = item["scores"].get(metric)
        if score is None:
            continue
        rows.append({
            "name": item["name"],
            "provider": item["provider"],
            "vendor": item["vendor"],
            "note": item["note"],
            "score": score,
        })
    rows.sort(key=lambda item: item["score"], reverse=True)
    best = rows[0]["score"] if rows else 0
    for row in rows:
        percent = row["score"] / best * 100 if best > 0 else 0
        row["percent"] = round(max(0, min(100, percent)), 2)
    return rows


def stats(items: list[dict]) -> dict:
    scores = [item["scores"]["overall"] for item in items
              if item["scores"]["overall"] is not None]
    return {
        "count": len(items),
        "avg": round(sum(scores) / len(scores), 1) if scores else 0,
        "best": max(scores) if scores else 0,
        "efficiency_count": sum(
            item["scores"]["efficiency"] is not None for item in items
        ),
    }


def _curve_rows(items: list) -> list[dict]:
    rows = []
    for item in items or []:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        score = _score(item.get("score"))
        if not name or score is None:
            continue
        provider = str(item.get("provider") or "").strip()
        rows.append({
            "name": name,
            "provider": provider,
            "vendor": VENDOR_GROUPS.get(provider, "other"),
            "note": "",
            "score": score,
        })
    rows.sort(key=lambda item: item["score"], reverse=True)
    best = rows[0]["score"] if rows else 0
    for row in rows:
        percent = row["score"] / best * 100 if best > 0 else 0
        row["percent"] = round(max(0, min(100, percent)), 2)
    return rows


def load_curves() -> dict:
    if not CURVES_FILE.exists():
        return {"updated": "", "source": {}, "versions": {}, "boards": []}
    data = read_yaml(CURVES_FILE)
    boards = []
    for key in ("spec26", "gb6", "snl"):
        raw = (data.get("metrics") or {}).get(key) or {}
        rows = _curve_rows(raw.get("rows") or [])
        if rows:
            boards.append({
                "key": key,
                "kind": "current",
                "name": str(raw.get("title") or key),
                "description": str(raw.get("description") or ""),
                "source_url": str(raw.get("source_url") or ""),
                "note": "5W 主板功耗对应原始分，线性插值，不外推。",
                "updated": str(data.get("updated") or ""),
                "source": data.get("source") or {},
                "rows": rows,
            })
    return {
        "updated": str(data.get("updated") or ""),
        "source": data.get("source") or {},
        "versions": data.get("versions") or {},
        "boards": boards,
    }


def legacy_boards(data: dict) -> list[dict]:
    boards = []
    for key, label in METRICS:
        rows = leaderboard(data["items"], key)
        if not rows:
            continue
        description, source_url = LEGACY_DETAILS[key]
        boards.append({
            "key": key,
            "kind": "legacy",
            "name": f"{label}榜",
            "description": description,
            "source_url": source_url,
            "note": "以骁龙 865 = 100 为相对基准，条形长度按榜首归一化。",
            "updated": data["updated"],
            "source": data["source"],
            "rows": rows,
        })
    return boards


def boards() -> list[dict]:
    return legacy_boards(load()) + load_curves()["boards"]


def _canonical_name(name: str) -> str:
    return NAME_ALIASES.get(name, name)


def count_all(boards: list[dict] | None = None) -> int:
    if boards is not None:
        return len({_canonical_name(row["name"]) for board in boards for row in board["rows"]})
    names = {_canonical_name(item["name"]) for item in load()["items"]}
    for board in load_curves()["boards"]:
        names.update(_canonical_name(row["name"]) for row in board["rows"])
    return len(names)
