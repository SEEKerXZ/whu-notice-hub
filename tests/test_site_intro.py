"""The home opens with Wave and keeps the live portal underneath."""
import re

from app import novel, ratings, socs


def test_old_intro_bookmarks_land_on_home(client):
    response = client.get("/intro", follow_redirects=False)
    assert response.status_code in (307, 308)
    assert response.headers["location"] == "/"
    assert 'id="journey"' in client.get("/intro", follow_redirects=True).text


def test_homepage_opens_directly_into_the_existing_portal(client):
    html = client.get("/").text
    assert html.count('id="journey"') == 1
    assert html.count('id="explore"') == 1
    assert html.count('id="searchInput"') == 1
    assert html.count('class="shortcut"') == 7
    assert html.count("<h1") == 1
    order = ['id="journey"', 'id="explore"', 'id="searchInput"', 'class="shortcuts"',
             'id="latest-heading"', 'id="faq"']
    assert [html.index(key) for key in order] == sorted(html.index(key) for key in order)
    assert 'href="#explore"' in html and 'class="skip" href="#main"' in html
    assert 'href="/" aria-current="page"' in html
    assert 'href="#searchInput" id="openSearch"' in html
    assert 'action="/notices" method="get" role="search"' in html
    assert 'id="searchPop"' in html and 'name="q"' in html
    for excluded in ('href="/intro"', "进入首页", "探索 Wave", "intro-choices", "<video", "<audio", 'type="range"'):
        assert excluded not in html
    assert f"{novel.count_all()} 章" in html
    assert f"{ratings.count_all()} 款模型" in html
    assert f"{socs.count_all()} 款" in html


def test_each_opening_link_points_to_a_real_portal_group(client):
    html = client.get("/").text
    for part, paths in (("news", ["/notices"]), ("study", ["/videos", "/projects", "/tools"]),
                        ("bench", ["/ratings", "/soc"]), ("book", ["/novel"])):
        assert f'href="#part-{part}" data-jump="{part}"' in html
        assert html.count(f'id="part-{part}"') == 1
        assert html.count(f'data-topic="{part}"') == len(paths)
        for url in paths:
            assert f'href="{url}" class="shortcut" data-topic="{part}"' in html


def test_home_effect_loads_only_on_home(client):
    html = client.get("/").text
    assert "向下探索" in html and "wave-horizon" in html and "wave-fallback" in html
    controls = client.get(re.search(r"/static/intro\.js\?v=[\w.-]+",html)[0]).text
    css = client.get(re.search(r"/static/intro\.css\?v=[\w.-]+",html)[0])
    assert css.status_code == 200 and "text/css" in css.headers["content-type"]
    assert "prefers-reduced-motion" in controls and "desktop.matches" in controls
    assert "scrollY" in controls and "pointermove" in controls and "focusin" in controls
    fx = client.get(re.search(r"/static/wave-space\.js\?v=[\w.-]+",controls)[0])
    assert fx.status_code == 200 and "javascript" in fx.headers["content-type"]
    assert "export function createSpace" in fx.text and "visibilitychange" in controls
    for url in ("/about", "/notices", "/ratings", "/novel", "/videos"):
        other = client.get(url).text
        assert 'href="/intro"' not in other and 'id="journey"' not in other
        assert "/static/wave-space.js" not in other and "/static/intro.js" not in other
    assert "免责声明" in client.get("/about").text


def test_desktop_active_section_and_old_bookmarks(client):
    for path, area in (("/", "wave"), ("/notices", "notices"), ("/videos", "study"),
                       ("/ratings", "benchmark"), ("/soc", "benchmark"), ("/novel", "novel")):
        assert f'data-area="{area}"' in client.get(path).text
    assert 'href="/ratings" aria-current="page"' in client.get("/ratings/archive").text
    assert 'aria-label="移动导航"' in client.get("/").text


def test_responsive_opening_and_return_controls(client):
    html = client.get("/").text
    controls = client.get(re.search(r"/static/intro\.js\?v=[\w.-]+",html)[0]).text
    css = client.get(re.search(r"/static/intro\.css\?v=[\w.-]+",html)[0]).text
    assert "matchMedia('screen').matches" in html
    assert "prefers-reduced-motion" in controls and "prefers-reduced-transparency" in controls
    assert "touchstart" in controls and "touchmove" in controls and "touchcancel" in controls
    assert "onWheel" in controls and "event.ctrlKey" in controls
    assert "safe-area-inset-bottom" in css and "max-width:560px" in css
    assert 'aria-label="网站菜单"' in html
    assert '<video' not in html and '<audio' not in html


def test_wave_opens_through_the_extruded_a(client):
    html = client.get("/").text
    assert 'class="wave-gate" href="#explore"' in html
    assert 'class="daybreak"' not in html and 'class="wave-rise"' not in html
    assert html.count('id="explore"') == 1
    controls = client.get(re.search(r"/static/intro\.js\?v=[\w.-]+", html)[0]).text
    css = client.get(re.search(r"/static/intro\.css\?v=[\w.-]+", html)[0]).text
    fx = client.get(re.search(r"/static/wave-space\.js\?v=[\w.-]+", controls)[0]).text
    assert "clip-path:circle" not in css
    assert "data-passed" in css and "data-passed" in controls
    assert "page-scale" in css and "page-scale" in controls
    assert "settleScroll()" in controls and "returnResistance()" in controls
    assert "passThrough()" in fx and "destination-out" in fx
    assert "counter:groups[1][1]" in fx
    assert "ctx.clip(outer)" in fx and "ctx.clip(inner)" in fx
    assert "getImageData(" not in fx and "toDataURL(" not in fx
