"""Delivery and browser compatibility checks for the motion assets.

Run node tests/motion_checks.js for the deterministic gesture and timing suite.
"""
import re
from collections import defaultdict
from pathlib import Path

import pytest


@pytest.fixture(autouse=True)
def independent_requests(monkeypatch):
    # Each page load in these tests represents a separate visitor.
    from app import web
    monkeypatch.setattr(web, "_hits", defaultdict(list))


@pytest.mark.parametrize(("url","scripts"), [
    ("/", ["intro.js?v=a3","intro.css?v=a3","wave-space.js?v=a3"]),
    ("/board", ["board.js?v=3"]),
    ("/build", ["build-scene.js?v=6","build.js?v=6","build-bench.js?v=6","build.css?v=6"]),
    ("/ai-lab", ["ai-lab.js?v=2","ai-lab.css?v=2"]),
    ("/ratings", ["aa.js?v=2","aa.css?v=2"]),
    ("/wuwa", ["wuwa.js?v=2","wuwa.css?v=2","wuwa-calendar.js?v=2","wuwa-calendar.css?v=2"]),
])
def test_motion_asset_versions(client,url,scripts):
    page=client.get(url)
    assert page.status_code==200
    for item in scripts+["desktop-glass.js?v=5","desktop-glass.css?v=4","wave.css?v=20261226c"]:
        assert "/static/"+item in page.text
        res=client.get("/static/"+item)
        assert res.status_code==200
        assert "immutable" in res.headers["cache-control"]
        assert res.content==Path("app/static",item.split("?")[0]).read_bytes()


def test_input_and_idle_scheduling(client):
    intro=client.get("/static/intro.js").text
    assert "event.ctrlKey" in intro and "window.visualViewport?.scale" in intro
    assert "prefers-reduced-motion" in intro
    assert "touch.atEdge" in intro and "clearReturnBrake" in intro
    assert "requestAnimationFrame(draw)" in intro and "document.hidden" in intro
    assert "setInterval(" not in intro
    home=client.get("/").text
    assert 'class="wave-gate" href="#explore"' in home
    fx=re.search(r"/static/wave-space\.js\?v=[\w.-]+",intro)[0]
    assert fx in home


def test_visible_graphics_only(client):
    for f in ("build-scene","board","desktop-glass"):
        text=client.get("/static/"+f+".js").text
        assert "IntersectionObserver" in text and "visibilitychange" in text
        assert "requestAnimationFrame" in text
        assert "setInterval(" not in text
    lab=client.get("/static/ai-lab.js").text
    assert "cancelAnimationFrame" in lab and "style.width" not in lab
    assert "style.width" not in client.get("/static/wuwa.js").text
    css=client.get("/static/intro.css").text
    assert "animation-play-state:paused" in css


@pytest.mark.parametrize("url", ["/ratings", "/ratings/archive", "/soc/overall"])
def test_scale_changes_preserve_bar_layout(client, url):
    html = client.get(url).text
    ratios = re.findall(r'style="--ratio:([\d.]+)"', html)
    assert len(ratios) >= 2
    assert all(0 <= float(value) <= 1 for value in ratios)
    assert "setProperty('--w'" not in html
    wave = client.get("/static/wave.css").text
    glass = client.get("/static/desktop-glass.css").text
    assert "scaleX(clamp(0,var(--ratio,1),1))" in wave
    assert "scaleX(var(--gs,1))" in glass
    assert not re.search(r"transition:[^;{}]*\b(?:width|height)\s", wave + glass)
