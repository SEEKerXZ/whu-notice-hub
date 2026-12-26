"""Regressions for public delivery, content freshness and per-page work."""
from collections import defaultdict
from pathlib import Path

import pytest


@pytest.fixture(autouse=True)
def quota(monkeypatch):
    from app import web
    monkeypatch.setattr(web, "_hits", defaultdict(list))


def test_versioned_assets_immutable_only_for_public_versions(client, monkeypatch):
    path = "/static/wave.css?v=20261226"
    css = client.get(path)
    assert "immutable" in css.headers["cache-control"]
    assert "max-age=604800" in css.headers["cache-control"]
    cached = client.get(path, headers={"If-None-Match": css.headers["etag"]})
    assert cached.status_code == 304 and not cached.content
    assert cached.headers["cache-control"] == css.headers["cache-control"]
    assert "immutable" not in client.get("/static/wave.css").headers["cache-control"]
    assert "immutable" not in client.get("/static/wave.css?v=1&x=a").headers["cache-control"]
    monkeypatch.setenv("WEB_USER", "reader")
    monkeypatch.setenv("WEB_PASSWORD", "test")
    assert client.get(path).status_code == 401
    assert "no-store" in client.get(path, auth=("reader", "test")).headers["cache-control"]


def test_anonymous_negotiation_and_revalidation(client):
    from app import delivery
    delivery._compressed.cache_clear()
    first = client.get("/", headers={"Accept-Encoding": "gzip"})
    assert first.headers["content-encoding"] == "gzip"
    assert "Accept-Encoding" in first.headers["vary"]
    assert first.headers["cache-control"] == "no-cache"
    again = client.get("/", headers={"Accept-Encoding": "gzip"})
    assert first.content == again.content and delivery._compressed.cache_info().hits == 1
    raw = client.get("/", headers={"Accept-Encoding": "br, gzip;q=0"})
    assert "content-encoding" not in raw.headers and raw.content == first.content
    cached = client.get("/", headers={"If-None-Match": '"earlier", ' + first.headers["etag"]})
    assert cached.status_code == 304 and not cached.content
    assert cached.headers["etag"] == first.headers["etag"]
    assert "Accept-Encoding" in cached.headers["vary"]


def test_sensitive_and_filtered_html_skip_shared_compression(client, monkeypatch):
    from app import delivery
    delivery._compressed.cache_clear()
    monkeypatch.setenv("PROJECT_SUBMIT_KEY", "fixture")
    for res in (client.get("/projects/new?key=fixture"),
                client.post("/projects/new", data={"key": "wrong"}),
                client.get("/does-not-exist")):
        assert "no-store" in res.headers["cache-control"]
        assert "etag" not in res.headers
    assert client.get("/notices?q=test").status_code == 200
    assert client.get("/", headers={"Cookie": "fixture=1"}).status_code == 200
    monkeypatch.setenv("WEB_USER", "reader")
    monkeypatch.setenv("WEB_PASSWORD", "test")
    res = client.get("/", auth=("reader", "test"))
    assert res.status_code == 200 and "no-store" in res.headers["cache-control"]
    assert delivery._compressed.cache_info().currsize == 0


def test_snapshot_reload_and_row_isolation(tmp_path, monkeypatch):
    from app import portal, snapshots
    path = tmp_path / "portal.yaml"
    path.write_text("videos: [{name: first}]")
    monkeypatch.setattr(portal, "PORTAL_FILE", path)
    snapshots._parse.cache_clear()
    portal.load()["videos"].clear()
    assert portal.load()["videos"][0]["name"] == "first"
    assert snapshots._parse.cache_info().hits == 1
    staged = tmp_path / "pending"
    staged.write_text("videos: [{name: later}]")
    staged.replace(path)
    assert portal.load()["videos"][0]["name"] == "later"
    path.unlink()
    assert portal.load()["videos"] == []


def test_home_never_reads_chapter_text_and_reader_opens_one(client, monkeypatch):
    from app import novel
    opened = []
    original = Path.read_text

    def read(path, *args, **kwargs):
        if path.is_relative_to(novel.CONTENT_ROOT):
            opened.append(path.name)
        return original(path, *args, **kwargs)

    monkeypatch.setattr(Path, "read_text", read)
    novel._characters.cache_clear()
    assert "100 章" in client.get("/").text and not opened
    assert client.get("/novel/1").status_code == 200
    assert opened == ["chapter-001.txt"]
    assert client.get("/novel/999").status_code == 404
    assert len(opened) == 1


def test_chapter_directory_tracks_edits_and_rejects_escapes(tmp_path, monkeypatch):
    from app import novel
    folder = tmp_path / "chapters"
    folder.mkdir()
    data = folder / "one"
    data.write_text("甲 乙")
    other = tmp_path / "other"
    other.write_text("private")
    (folder / "outside").symlink_to(other)
    manifest = tmp_path / "novel.yaml"
    manifest.write_text("volumes:\n- chapters:\n  - {number: 1, file: one}\n"
                        "  - {number: 2, file: ../other}\n  - {number: 3, file: outside}\n")
    monkeypatch.setattr(novel, "CONTENT_ROOT", folder)
    monkeypatch.setattr(novel, "NOVEL_FILE", manifest)
    assert novel.count_all() == 1
    assert novel.load()["character_count"] == 2
    assert novel.load()["character_count"] == 2
    assert novel.chapter(2) is None and novel.chapter(3) is None
    data.write_text("甲乙丙丁")
    assert novel.load()["character_count"] == 4
    assert novel.chapter(1)["characters"] == 4
    data.unlink()
    assert novel.count_all() == 0 and novel.chapter(1) is None


def test_projection_keeps_body_search_and_api_fresh(client):
    from app import db
    before = client.get("/").headers["etag"]
    conn = db.connect()
    try:
        rows = db.query_notices(conn, preview=True, q="正文内容")
        assert rows and "content_md" not in rows[0].keys()
        conn.execute("UPDATE notices SET title=? WHERE id=?", ("变化立即可见", rows[0]["id"]))
        conn.commit()
    finally:
        conn.close()
    home = client.get("/", headers={"If-None-Match": before})
    assert home.status_code == 200 and "变化立即可见" in home.text
    result = client.get("/api/notices?q=正文内容").json()["data"][0]
    assert result["content_md"] == "正文内容" and result["title"] == "变化立即可见"


def test_light_directory_walks_volumes_once_per_visit(client, monkeypatch):
    from app import novel
    original = novel.os.scandir
    visits = []

    def observe(path):
        if isinstance(path, Path) and path.is_relative_to(novel.CONTENT_ROOT):
            visits.append(path)
        return original(path)

    monkeypatch.setattr(novel.os, "scandir", observe)
    assert novel.count_all() == 100
    assert len(visits) == len(set(visits)) == 5
    visits.clear()
    assert novel.chapter(100)["number"] == 100
    assert len(visits) == 5


def test_early_transition_and_conditional_desktop_resources(client):
    for path in ("/", "/build", "/novel/1"):
        html = client.get(path).text
        assert html.index("@view-transition") < html.index('id="desktopGlass"')
        assert "prefers-reduced-motion: no-preference" in html
        assert 'data-href="/static/desktop-glass.css' in html
        assert "if (media.matches && !glass.hasAttribute('href'))" in html
        assert ('modulepreload' in html) == (path == "/")
