"""Small, process-local caches for published files. No request or database state."""
from __future__ import annotations

from copy import deepcopy
from functools import lru_cache
from os import stat_result
from pathlib import Path

import yaml


def revision(st: stat_result) -> tuple[int, ...]:
    # Include identity for atomic replacements, even with preserved timestamps.
    return st.st_dev, st.st_ino, st.st_mtime_ns, st.st_ctime_ns, st.st_size


@lru_cache(maxsize=24)
def _parse(path: Path, version: tuple[int, ...]) -> dict:
    return yaml.safe_load(path.read_text(encoding="utf-8")) or {}


def read_yaml(path: Path) -> dict:
    """Reload on the first request after an edit. Never share mutable rows."""
    return deepcopy(_parse(path, revision(path.stat())))
