"""The build bench is isolated from the regular hardware lesson and scoreboards."""

from collections import defaultdict

import pytest


@pytest.fixture(autouse=True)
def separate_browser(monkeypatch):
    from app import web
    monkeypatch.setattr(web, "_hits", defaultdict(list))


def test_studio_navigation(client):
    for path in ["/", "/board", "/ai-lab", "/ratings"]:
        html = client.get(path).text
        assert html.count('href="/build"') >= (3 if path in ["/", "/board"] else 2)
        assert 'src="/static/build' not in html
        assert 'href="/static/build' not in html
    assert "lab-studio" in client.get("/").text
    assert "去装机跑分" in client.get("/board").text


def test_build_page(client):
    response = client.get("/build", follow_redirects=False)
    assert response.status_code == 200
    html = response.text
    assert 'id="buildLab"' in html
    assert 'href="/build" aria-current="page"' in html
    assert 'href="/board"' in html and 'id="journey"' not in html
    assert '模拟' in html and '<canvas' in html
    assert 'src="/static/board.js' not in html
    assert html.index("build-data.js") < html.index("build-engine.js") < html.index("build.js")
    for asset in ("build-data.js", "build.css", "build-bench.css", "build-engine.js", "build-scene.js", "build-bench.js", "build.js"):
        version = 6 if asset in ("build-scene.js", "build.js", "build.css", "build-bench.js") else 4
        path = f"/static/{asset}?v={version}"
        assert path in html
        result = client.get(path)
        assert result.status_code == 200
        assert ("javascript" if asset.endswith(".js") else "text/css") in result.headers["content-type"]
        for api in ("fetch(", "XMLHttpRequest", "sendBeacon", "localStorage", "document.cookie"):
            assert api not in result.text


def test_build_modules(client):
    for asset, entry in (("engine", "WaveEngine"), ("scene", "WaveScene"), ("bench", "WaveBench")):
        assert entry in client.get(f"/static/build-{asset}.js").text
    main = client.get("/static/build.js").text
    for feature in ["WaveEngine", "WaveScene", "WaveBench", "inspect(", "bench(", "pointermove", "showModal("]:
        assert feature in main



def test_build_catalog_provenance(client):
    html = client.get("/build").text
    assert 'id="pcBoard"' in html and "人民币历史参考价" in html
    catalog = client.get("/static/build-engine.js").text + client.get("/static/build-data.js").text
    for label in ("9950X3D2", "270K Plus", "RX 9070 XT", "Arc B580", "RTX 5090 D V2", "Kingston", "990 PRO", "GeForce", "7950X", "AK620", "Pure Power 12 M", "opendata.blender.org"):
        assert label in catalog
    for legacy in ("Wave S5", "霜翼", "潮汐", "星核", "棱镜", "Math.log("):
        assert legacy not in catalog
    result = client.get("/static/build-bench.js").text
    assert "Blender" in result and "中位数" in result
    assert "综合得分" not in result


def test_build_quick_picks(client):
    html = client.get("/build").text
    assert 'data-act="cycle"' in html and 'data-act="all"' in html
    assert 'data-act="library"' in html and 'data-slot="board"' in html
    main = client.get("/static/build.js").text
    for key in ("pcSearch", "pcBrand", "pcFit", "pcSort", "pcCategories", "pcShelf", "E.fits(", "nextBatch("):
        assert key in main
