"""《豪宇修仙传》分卷章节配置与正文读取。"""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from .snapshots import read_yaml, revision

ROOT = Path(__file__).resolve().parent.parent
NOVEL_FILE = ROOT / "config" / "novel.yaml"
CONTENT_ROOT = ROOT / "content" / "novel" / "haoyu-xiuxian-zhuan"
DEFAULT_TITLE = "豪宇修仙传"


def _read_chapter(filename: str) -> str | None:
    path = (CONTENT_ROOT / filename).resolve()
    try:
        path.relative_to(CONTENT_ROOT.resolve())
    except ValueError:
        return None
    if not path.is_file():
        return None
    return path.read_text(encoding="utf-8").strip()


@lru_cache(maxsize=256)
def _characters(path: str, version: tuple[int, ...]) -> int:
    return sum(not ch.isspace() for ch in Path(path).read_text(encoding="utf-8"))


def _entries(root: Path, folder: str) -> dict[str, os.DirEntry]:
    """Resolve each volume once. Keep directory entries for this request only."""
    directory = (root / folder).resolve()
    directory.relative_to(root)
    with os.scandir(directory) as files:
        return {entry.name: entry for entry in files}


def _chapter_item(raw: dict, volume: int, volume_label: str, root: Path,
                  parents: dict[str, dict[str, os.DirEntry]], characters: bool) -> dict | None:
    if not isinstance(raw, dict):
        return None
    filename = str(raw.get("file") or "")
    if not filename:
        return None
    try:
        number = int(raw.get("number"))
        folder, name = os.path.split(filename)
        if folder not in parents:
            parents[folder] = _entries(root, folder)
        entry = parents[folder].get(name)
        if entry is None:
            return None
        if entry.is_symlink():
            Path(entry.path).resolve().relative_to(root)
        if not entry.is_file():
            return None
        # Directory scans usually supply the file type. Only the chapter
        # index needs per-file timestamps to verify cached character totals.
        count = _characters(entry.path, revision(entry.stat())) if characters else 0
    except (OSError, RuntimeError, TypeError, ValueError):
        return None
    return {
        "number": number,
        "label": str(raw.get("label") or f"第{number}章"),
        "title": str(raw.get("title") or "").strip(),
        "summary": str(raw.get("summary") or "").strip(),
        "file": filename,
        "characters": count,
        "volume": volume,
        "volume_label": volume_label,
    }


def load(*, characters: bool = True) -> dict:
    """Only the full directory needs character totals, never the home page."""
    if not NOVEL_FILE.exists():
        return {
            "title": DEFAULT_TITLE,
            "description": "",
            "volume": "第一卷",
            "volumes": [],
            "chapters": [],
            "volume_count": 0,
            "character_count": 0,
        }
    data = read_yaml(NOVEL_FILE)
    root = CONTENT_ROOT.resolve()
    parents: dict[str, dict[str, os.DirEntry]] = {}
    volumes = []
    chapters = []
    for index, vraw in enumerate(data.get("volumes") or [], 1):
        if not isinstance(vraw, dict):
            continue
        try:
            volume = int(vraw.get("number") or index)
        except (TypeError, ValueError):
            volume = index
        label = str(vraw.get("label") or f"第{volume}卷")
        items = []
        for craw in vraw.get("chapters") or []:
            item = _chapter_item(craw, volume, label, root, parents, characters)
            if item:
                items.append(item)
        items.sort(key=lambda x: x["number"])
        volumes.append({
            "number": volume,
            "label": label,
            "chapters": items,
            "characters": sum(x["characters"] for x in items),
        })
        chapters.extend(items)
    chapters.sort(key=lambda x: x["number"])
    return {
        "title": str(data.get("title") or DEFAULT_TITLE),
        "description": str(data.get("description") or ""),
        "volume": volumes[0]["label"] if volumes else "第一卷",
        "volumes": volumes,
        "chapters": chapters,
        "volume_count": len(volumes),
        "character_count": sum(x["characters"] for x in chapters),
    }


def chapter(number: int, book: dict | None = None) -> dict | None:
    data = book if book is not None else load(characters=False)
    chapters = data["chapters"]
    for index, item in enumerate(chapters):
        if item["number"] != number:
            continue
        text = _read_chapter(item["file"])
        if text is None:
            return None
        return {
            **item,
            "characters": sum(not ch.isspace() for ch in text),
            "paragraphs": [line.strip() for line in text.splitlines() if line.strip()],
            "previous": chapters[index - 1] if index > 0 else None,
            "next": chapters[index + 1] if index + 1 < len(chapters) else None,
        }
    return None


def count_all() -> int:
    return len(load(characters=False)["chapters"])
