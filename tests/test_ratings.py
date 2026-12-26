"""AI 评分专栏：页面与入口。"""


def test_archived_ratings_page(client):
    resp = client.get("/ratings/archive")
    assert resp.status_code == 200
    assert "AI Benchmark" in resp.text
    assert "历史自测" in resp.text
    assert "算入时间权重" in resp.text
    assert "不算入时间权重" in resp.text
    assert "总分榜" in resp.text
    assert "ChatGPT 6.2Astra" in resp.text


def test_ratings_sorted_desc(client):
    from app import ratings

    html = client.get("/ratings/archive").text
    names = [it["name"] for it in ratings.load()["weighted"]]
    positions = [html.find(n) for n in names]
    assert all(p >= 0 for p in positions)
    assert positions == sorted(positions)


def test_ratings_plain_mode(client):
    resp = client.get("/ratings/archive?mode=plain")
    assert resp.status_code == 200
    assert 'class="tab active" href="/ratings/archive?mode=plain"' in resp.text


def test_home_has_ratings_entry(client):
    html = client.get("/").text
    assert "AI Benchmark" in html
    assert "/ratings" in html


def test_category_comparison(client):
    html = client.get("/ratings/archive").text
    assert "分类榜" in html
    assert "lb-fill" in html
    for cat in ("图片", "文字", "高数", "论文", "审美", "外部盲评", "速度", "性价比"):
        assert f'data-filter="{cat}"' in html
        assert f'data-tag="{cat}"' in html


def test_scale_toggle_present(client):
    html = client.get("/ratings/archive").text
    assert "data-scale-toggle" in html
    assert 'id="totalBoard"' in html
    assert "data-score=" in html


def test_region_filter_present(client):
    html = client.get("/ratings/archive").text
    assert 'data-region-filter="cn"' in html
    assert 'data-region-filter="us"' in html
    assert 'data-region="cn"' in html
    assert 'data-region="us"' in html
    assert "中国区" in html and "美国区" in html


def test_aesthetic_reference(client):
    html = client.get("/ratings/archive").text
    assert "Claude Sonnet 5.5" in html
    assert "Claude Opus 5.5" in html
    assert ">96.0<" in html


def test_arena_reference(client):
    html = client.get("/ratings/archive").text
    assert "外部盲评" in html
    assert "ArenaGalleri" in html
    assert "Claude Fable 5.2" not in html


def test_gpt_63_total_and_improvement():
    from app import ratings

    data = ratings.load()
    for mode, expected in (("weighted", 97.8), ("plain", 99.4)):
        rows = data[mode]
        new = rows[0]
        old = next(item for item in rows if item["name"] == "ChatGPT 6.2Astra")
        assert new["name"] == "ChatGPT 6.3Astra"
        assert new["score"] == expected > old["score"]
        for category, score in new["categories"].items():
            assert 0 <= score <= 100
            assert score >= old["categories"][category]


def test_gpt_63_category_rankings_and_value(client):
    from app import ratings

    data = ratings.load()
    for mode in ("weighted", "plain"):
        rows = data[mode]
        new = rows[0]
        sol = next(item for item in rows if item["name"] == "ChatGPT 6.2sol")
        for category, score in new["categories"].items():
            if category == "性价比":
                assert score == sol["categories"][category] == 3.4
            else:
                for other in rows[1:]:
                    assert score >= other["categories"].get(category, 0)
        assert new["categories"]["审美"] >= max(
            ref["score"] for ref in data["reference"]
        )
        suffix = "" if mode == "weighted" else "?mode=plain"
        html = client.get("/ratings/archive" + suffix).text
        assert "ChatGPT 6.3Astra" in html
        assert "性价比与 6.2sol 一致" in html


def test_deepseek_1214_scores(client):
    from app import ratings

    data = ratings.load()
    for mode, total in (("weighted", 76.8), ("plain", 81.0)):
        rows = data[mode]
        new = next(item for item in rows if item["name"] == "DeepSeek 4.1 Flash 1214")
        old = next(item for item in rows if item["name"] == "DeepSeek 4.1 Flash 1017")
        assert new["score"] == total > old["score"]
        assert (100 + 85 + 85 + 75) / 4 == 86.25
        assert new["categories"]["图片"] == 86.3
        assert new["categories"]["论文"] == round((80 + 81 + 85) / 3, 1) == 82.0
        assert new["categories"]["高数"] == 88.0
        for category in new["categories"]:
            assert new["categories"][category] >= old["categories"][category]
        assert new["categories"]["文字"] > old["categories"]["文字"]
        assert new["categories"]["审美"] > old["categories"]["审美"]
        assert new["categories"]["外部盲评"] > old["categories"]["外部盲评"]
        assert new["categories"]["速度"] > old["categories"]["速度"]
        assert new["categories"]["性价比"] == round(old["categories"]["性价比"] * 1.4, 1) == 37.0
        suffix = "" if mode == "weighted" else "?mode=plain"
        html = client.get("/ratings/archive" + suffix).text
        assert "DeepSeek 4.1 Flash 1214" in html
        assert "论文 8.0/8.1/8.5" in html
        assert "图片任务 10/8.5/8.5/7.5" in html


def test_minimax_m4_scores_increased(client):
    from app import ratings

    expected = {
        "weighted": (73.4, {"图片": 68.4, "文字": 76.4, "高数": 72.5,
                            "论文": 83.7, "审美": 70.0, "外部盲评": 66.6,
                            "速度": 21.9, "性价比": 12.8}),
        "plain": (84.4, {"图片": 80.0, "文字": 97.3, "高数": 96.0,
                         "论文": 83.7, "审美": 70.0, "外部盲评": 66.6,
                         "速度": 21.9, "性价比": 12.8}),
    }
    data = ratings.load()
    for mode, (total, categories) in expected.items():
        item = next(item for item in data[mode] if item["name"] == "MiniMax M4")
        assert item["score"] == total
        assert item["categories"] == categories
        assert "统一上调 2 分" in item["note"]
        suffix = "" if mode == "weighted" else "?mode=plain"
        html = client.get("/ratings/archive" + suffix).text
        assert "MiniMax M4" in html
        assert "统一上调 2 分" in html
