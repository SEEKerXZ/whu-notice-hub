"""《豪宇修仙传》分卷目录、逐章阅读与正文完整性。"""


def test_novel_page_lists_all_volumes_and_chapters(client):
    resp = client.get("/novel")
    assert resp.status_code == 200
    assert "豪宇修仙传" in resp.text
    for volume in ("第一卷", "第二卷", "第三卷", "第四卷", "第五卷"):
        assert volume in resp.text
    for number, title in (
        (1, "山门上挂着一个人"),
        (20, "筑基以后，麻烦更多了"),
        (21, "锅灰的外出证明"),
        (41, "回宗先对账"),
        (61, "元婴也要领月例"),
        (81, "战后的账单"),
        (100, "后山又炸了"),
    ):
        assert title in resp.text
        assert f'href="/novel/{number}"' in resp.text
    assert 'href="/novel/101"' not in resp.text
    assert "已完结" in resp.text


def test_novel_first_chapter_full_text_and_navigation(client):
    resp = client.get("/novel/1")
    assert resp.status_code == 200
    assert "青云宗的山门上长了个人" in resp.text
    assert "鞘中那声嗡鸣却迟迟未散" in resp.text
    assert "已是第一章" in resp.text
    assert 'href="/novel/2"' in resp.text


def test_novel_cross_volume_navigation(client):
    last_of_v1 = client.get("/novel/20")
    assert last_of_v1.status_code == 200
    assert "筑基以后，麻烦更多了" in last_of_v1.text
    assert 'href="/novel/19"' in last_of_v1.text
    assert 'href="/novel/21"' in last_of_v1.text
    assert "第二卷" in last_of_v1.text

    first_of_v2 = client.get("/novel/21")
    assert first_of_v2.status_code == 200
    assert "锅灰的外出证明" in first_of_v2.text
    assert 'href="/novel/20"' in first_of_v2.text
    assert 'href="/novel/22"' in first_of_v2.text
    assert "第一卷" in first_of_v2.text


def test_novel_final_chapter_complete(client):
    resp = client.get("/novel/100")
    assert resp.status_code == 200
    assert "后山又炸了" in resp.text
    assert "全书完" in resp.text
    assert 'href="/novel/99"' in resp.text
    assert 'href="/novel/101"' not in resp.text


def test_novel_invalid_chapter_is_404(client):
    resp = client.get("/novel/999")
    assert resp.status_code == 404
    assert "404" in resp.text


def test_novel_content_counts():
    from app import novel

    data = novel.load()
    assert data["volume_count"] == 5
    assert len(data["chapters"]) == 100
    assert [v["label"] for v in data["volumes"]] == ["第一卷", "第二卷", "第三卷", "第四卷", "第五卷"]
    assert [len(v["chapters"]) for v in data["volumes"]] == [20, 20, 20, 20, 20]
    assert [item["characters"] for item in data["chapters"][:4]] == [2914, 2860, 2768, 2743]
    assert data["character_count"] == 232174
    paragraphs = [len(novel.chapter(number)["paragraphs"]) for number in (1, 2, 3, 4, 100)]
    assert paragraphs == [99, 92, 121, 105, 44]


def test_home_has_novel_entry(client):
    html = client.get("/").text
    assert "小说连载" in html
    assert 'href="/novel"' in html
    assert "七个板块" in html
    assert "100 章" in html
