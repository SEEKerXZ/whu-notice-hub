"""Interactive lessons are first-party assets and load only on their pages."""

from collections import defaultdict

import pytest


@pytest.fixture(autouse=True)
def isolated_request_history(monkeypatch):
    # Each test models a separate visit. Do not spend the quota of other tests.
    from app import web
    monkeypatch.setattr(web, "_hits", defaultdict(list))


def test_lab_navigation_and_home_counts(client):
    home = client.get("/").text
    assert home.count('class="shortcut"') == 8
    assert 'aria-label="互动解析"' in home
    for path in ["/", "/notices", "/about", "/ratings"]:
        html = client.get(path).text
        assert html.count('href="/board"') >= 2
        assert html.count('href="/ai-lab"') >= 2
        assert 'src="/static/board.js' not in html
        assert 'src="/static/ai-lab.js' not in html


def test_interactive_modules(client):
    for name, mount, other in [('board','boardLab','ai-lab'),('ai-lab','aiLab','board')]:
        response = client.get('/'+name, follow_redirects=False)
        assert response.status_code == 200
        html = response.text
        assert f'id="{mount}"' in html
        assert f'href="/{name}" aria-current="page"' in html
        assert f'href="/{other}"' in html
        assert 'href="/#explore"' in html and 'id="journey"' not in html
        assert f'/static/{other}.js' not in html
        for ext in ['js','css']:
            version = 2 if name == 'ai-lab' else (3 if ext == 'js' else 1)
            file = f'/static/{name}.{ext}?v={version}'
            assert file in html
            asset = client.get(file)
            assert asset.status_code == 200
            assert mount in asset.text
            assert ('javascript' if ext=='js' else 'text/css') in asset.headers['content-type']


def test_lab_core_interactions(client):
    board = client.get('/static/board.js').text
    for keyword in ('pointerdown','pointermove','keydown','内存','芯片组','处理器','机箱面板','SATA','M.2','PCIe'):
        assert keyword in board
    lesson = client.get('/static/ai-lab.js').text
    for keyword in ('分词','词元','注意力','向量','温度','自回归','softmax','教学'):
        assert keyword in lesson
    assert 'fetch(' not in lesson
