"""手机芯片 Benchmark：数据、目录、独立榜单与入口。"""


def test_soc_page_only_has_board_entries(client):
    resp = client.get("/soc")
    assert resp.status_code == 200
    for text in ("手机芯片 Benchmark", "现行能效", "旧版相对性能"):
        assert text in resp.text
    for key in ("spec26", "gb6", "snl", "overall", "cpu", "gpu", "efficiency"):
        assert f'href="/soc/{key}"' in resp.text
    assert 'id="totalBoard"' not in resp.text
    assert '<div class="lb-row"' not in resp.text
    assert "A20 Pro" not in resp.text


def test_soc_detail_pages(client):
    expected = {
        "/soc/spec26": ("SPEC26 单核 @ 5W", "A20 Pro", ">6.8<"),
        "/soc/gb6": ("Geekbench 6 多核 @ 5W", "A20 Pro", ">7010.4<"),
        "/soc/snl": ("3DMark SNL @ 5W", "A20 Pro", ">2645.5<"),
        "/soc/overall": ("综合性能榜", "骁龙 8 Elite Gen5", ">392.9<"),
        "/soc/cpu": ("CPU 性能榜", "骁龙 8 Elite Gen5", ">299.4<", "单核权重 30%"),
        "/soc/gpu": ("GPU 性能榜", "天玑 9500", ">654.8<", "峰值性能与持续性能各占 50%"),
        "/soc/efficiency": ("CPU 能效榜", "玄戒 O1", ">171.5<", "3W–5W"),
    }
    for path, markers in expected.items():
        resp = client.get(path)
        assert resp.status_code == 200
        for marker in markers:
            assert marker in resp.text
        assert 'id="totalBoard"' in resp.text
        assert "返回手机芯片榜单选择" in resp.text


def test_soc_data_sorted_and_normalized():
    from app import socs

    data = socs.load()
    assert len(data["items"]) == 26
    rows = socs.leaderboard(data["items"], "overall")
    scores = [row["score"] for row in rows]
    assert scores == sorted(scores, reverse=True)
    assert rows[0]["name"] == "骁龙 8 Elite Gen5"
    assert rows[0]["percent"] == 100
    assert rows[-1]["name"] == "骁龙 865"
    assert rows[-1]["score"] == 100


def test_soc_efficiency_missing_is_not_zero():
    from app import socs

    data = socs.load()
    rows = socs.leaderboard(data["items"], "efficiency")
    assert len(rows) == 14
    assert all(row["score"] > 0 for row in rows)
    assert "骁龙 8 Elite Gen5" not in {row["name"] for row in rows}
    assert socs.stats(data["items"])["efficiency_count"] == 14


def test_soc_vendor_filter_and_scale(client):
    html = client.get("/soc/overall").text
    for vendor in ("all", "qualcomm", "mediatek", "apple", "other"):
        assert f'data-vendor-filter="{vendor}"' in html
    assert 'data-vendor="qualcomm"' in html
    assert 'data-vendor="other"' in html
    assert "data-scale-toggle" in html
    assert 'id="totalBoard"' in html


def test_soc_source_and_snapshot(client):
    html = client.get("/soc/spec26").text
    assert "https://socpk.com/" in html
    assert "https://socpk.com/chart/mobile-soc-spec26" in html
    assert "2026-12-13" in html
    assert "未复现实测" in html
    assert "不会自动实时同步" in html


def test_soc_current_curve_data():
    from app import socs

    boards = {board["key"]: board["rows"] for board in socs.load_curves()["boards"]}
    assert {key: len(rows) for key, rows in boards.items()} == {
        "spec26": 15, "gb6": 33, "snl": 31,
    }
    assert boards["spec26"][0]["name"] == "A20 Pro"
    assert boards["spec26"][0]["score"] == 6.8
    assert next(row for row in boards["gb6"] if row["name"] == "A20 Pro")["score"] == 7010.4
    assert next(row for row in boards["snl"] if row["name"] == "A20 Pro")["score"] == 2645.5
    assert socs.count_all() == 45


def test_soc_current_models_on_detail_pages(client):
    expected = {
        "/soc/spec26": ("A20 Pro", "骁龙 8 Elite Extreme Gen 6", "天玑 9600 Pro"),
        "/soc/gb6": ("玄戒 O3 (LPD6)", "Exynos 2600"),
        "/soc/snl": ("麒麟 9050 Pro",),
    }
    for path, names in expected.items():
        html = client.get(path).text
        for name in names:
            assert name in html
        assert "线性插值" in html
        assert "不外推" in html


def test_soc_invalid_board_is_404(client):
    resp = client.get("/soc/not-a-board")
    assert resp.status_code == 404
    assert "404" in resp.text


def test_home_has_soc_entry(client):
    from app import socs

    html = client.get("/").text
    assert "手机芯片" in html
    assert 'href="/soc"' in html
    assert f"{socs.count_all()} 款" in html
