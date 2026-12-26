"""The live AI leaderboard is independent of all legacy rankings."""
import json
import re

import pytest

from app import ratings


@pytest.mark.parametrize("route", [
    "/ratings", "/benchmark", "/ratings?mode=plain",
    "/ratings?mode=weighted", "/benchmark?mode=plain",
])
def test_current_routes_use_the_same_aa_scores(client, route):
    resp = client.get(route)
    assert resp.status_code == 200
    html = resp.text
    board = ratings.load_aa()
    assert board["metric"] in html and board["source"] in html
    assert board["as_of"] in html and "https://artificialanalysis.ai/" in html
    assert all(term not in html for term in (
        "算入时间权重", "ArenaGalleri", "ChatGPT 6.3Astra", "分类榜", "原始平均分",
    ))
    assert 'href="/ratings/archive"' in html
    rows = board["models"]
    assert [int(v) for v in re.findall('data-score="([0-9]+)"', html)] == [m["score"] for m in rows]
    assert [m["score"] for m in rows] == sorted((m["score"] for m in rows), reverse=True)
    for model in rows:
        assert model["name"] in html and model["setting"] in html
        assert 'href="https://artificialanalysis.ai/models/' + model["slug"] + '"' in html
        assert model["rank"] == 1 + sum(m["score"] > model["score"] for m in rows)
    assert 'data-region-filter="cn"' in html and 'data-region-filter="us"' in html
    assert 'aria-label="搜索模型或厂商"' in html and 'data-scale-toggle=' in html


def test_snapshot_and_home_count(client):
    board = ratings.load_aa()
    entries = board["models"]
    assert len(entries) == len({m["slug"] for m in entries}) == ratings.count_all() > 0
    assert f"{len(entries)} 款模型" in client.get("/").text
    assert set(m["region"] for m in entries) == {"cn", "us"}
    assert client.get("/static/aa.js").status_code == 200
    assert client.get("/static/aa.css").status_code == 200
    if board["as_of"] == "2026-12-26":
        assert len(entries) == 20
        lookup = {m["name"]: (m["score"], m["setting"]) for m in entries}
        assert lookup["Claude Opus 5.6"] == (65, "Max, Default Fallback")
        assert lookup["GPT-6.3 Astra"] == (61, "Max")
        assert lookup["DeepSeek V4.1 Flash 1214"] == (40, "Max")
        assert lookup["Kimi K3.1 Pro"] == lookup["MiniMax-M4"] == (43, "Max")


def test_aa_invalid_entries_and_ties(monkeypatch, tmp_path):
    path = tmp_path / "board.json"
    monkeypatch.setattr(ratings, "AA_FILE", path)
    one = dict(name="Example", provider="Example", region="us", score=1, slug="first")
    rows = [one, one, dict(one, slug="second", score=2), dict(one, slug="third", score=2),
            dict(one, slug="zero", score=0), dict(one, slug="../bad", score=4)]
    for i, score in enumerate((None, "", "65", True, -1, float("inf"), float("nan"))):
        rows.append(dict(one, slug=f"bad-{i}", score=score))
    path.write_text(json.dumps(dict(source=ratings.AA_SOURCE, metric=ratings.AA_METRIC,
                                    as_of="2026-12-25", models=rows)))
    result = ratings.load_aa()["models"]
    assert [(m["score"], m["rank"]) for m in result] == [(2, 1), (2, 1), (1, 3), (0, 4)]


def test_absent_or_wrong_aa_snapshot_never_shows_personal_scores(client, monkeypatch, tmp_path):
    path = tmp_path / "board.json"
    monkeypatch.setattr(ratings, "AA_FILE", path)
    for body in (None, "not JSON", "null", '{"metric":"Another index"}'):
        if body is not None:
            path.write_text(body)
        assert ratings.count_all() == 0
        response = client.get("/ratings")
        assert response.status_code == 200
        assert "暂时无法载入快照" in response.text
        assert "ChatGPT 6.3Astra" not in response.text
        assert ratings.AA_SOURCE in response.text
        assert client.get("/").status_code == 200
