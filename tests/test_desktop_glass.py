"""Desktop artwork is optional. All navigation also works without it."""

import re


def test_desktop_gate_and_fallback(client):
    html = client.get("/").text
    gate = re.search(r'<link id="desktopGlass" [^>]+>', html)[0]
    assert all(s in gate for s in ("min-width: 801px", "hover: hover", "pointer: fine"))
    assert "if (media.matches) import(" in html
    assert 'src="/static/wave-lines.svg' in html
    assert 'action="/notices"' in html
    assert 'href="/ratings" class="shortcut"' in html
    assert html.count('class="shortcut"') == 8
    assert "prefers-reduced-motion: reduce" in html


def test_all_desktop_assets_are_served(client):
    html = client.get("/notices").text
    for ext, mime in (("css", "text/css"), ("js", "javascript")):
        url = re.search(r"/static/desktop-glass\." + ext + r"\?v=[\w.-]+", html)[0]
        response = client.get(url)
        assert response.status_code == 200
        assert mime in response.headers["content-type"]
        assert "prefers-reduced-motion" in response.text
        assert "prefers-reduced-transparency" in response.text
    assert client.get("/static/wave-lines.svg").headers["content-type"].startswith("image/svg+xml")
