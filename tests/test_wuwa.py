"""Tests for the public calendar, independent of production data and external services."""
import json
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

import pytest
from fastapi.testclient import TestClient
from lxml import html

from app import wuwa as w
from app.web import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(w, "NEWS", tmp_path / "wuwa-news.json")
    monkeypatch.setenv("DB_PATH", str(tmp_path / "calendar.db"))
    return TestClient(app)


def test_page(client):
    res = client.get("/wuwa")
    assert res.status_code == 200
    tree = html.fromstring(res.text)
    ids = tree.xpath('//@id')
    assert len(ids) == len(set(ids))
    doc = json.loads(tree.get_element_by_id("tide-data").text)
    assert doc["name"] in tree.xpath("string(//title)")
    assert tree.xpath('//a[@data-tab]/@data-tab') == ["today", "calendar", "banners", "plan", "play", "archive"]
    assert all(tree.get_element_by_id(i) is not None for i in tree.xpath('//a[@data-tab]/@aria-controls'))
    assert not tree.xpath('//script[starts-with(@src, "/static/wuwa-play")]')
    game = tree.get_element_by_id("tide-play").get("data-file")
    assert game.startswith("/static/wuwa-play.js?v=") and client.get(game).status_code == 200
    assert "pw-input" in ids and "tp-pool" in ids and "tr-face" in ids
    assert not tree.xpath('//video | //audio | //iframe')
    assert len(tree.xpath('//select[@id="tp-pool"]/optgroup/option')) == 6
    assert "露西" not in tree.get_element_by_id("tp-pool").text_content()
    assert all("immutable" in client.get(p).headers.get("cache-control", "") for p in
               tree.xpath('//script[starts-with(@src, "/static/wuwa")]/@src | //link[starts-with(@href, "/static/wuwa")]/@href'))
    assert tree.xpath('//img[@src=$url]', url=doc["cover"])
    assert all(client.get(p).status_code == 200 for p in
               tree.xpath('//script[starts-with(@src, "/static/wuwa")]/@src | //link[starts-with(@href, "/static/wuwa")]/@href'))
    assert "autoplay" not in res.text.lower()
    assert "/wuwa/calendar.ics" in res.text


def test_version_and_sources():
    data = w.calendar()
    events = data["events"]
    by_id = {e["id"]: e for e in events}
    assert len(by_id) == len(events) >= 20
    assert data["history"][0][:3] == [data["version"], data["name"], data["date"]]
    assert all(a[2] > b[2] for a,b in zip(data["history"],data["history"][1:]))
    assert all(e["source"].startswith("https://") for e in events)
    assert all(e["end"] is None for e in events if e.get("permanent"))
    assert not by_id["v4-compensation"].get("permanent")
    assert by_id["v4-compensation"]["end"] is None
    assert by_id["v4-phase1"]["end"] + 1 == by_id["v4-phase2"]["start"]
    assert by_id["v4-phase2"]["start"] == 1000 * datetime(2027,1,14,2,tzinfo=timezone.utc).timestamp()
    assert by_id["v4-photo"]["end"] + 6*3600000 == by_id["v4-phase1"]["end"]
    entries = {c["name"]:c for e in events for c in e.get("chars", [])}
    assert len(entries) == 8
    assert entries["露希尔"]["art"] != entries["露西"]["art"]
    assert entries["露希尔"]["weapon"] == "喵呜"
    assert {k: entries[k]["type"] for k in ["露西","丽贝卡","清宵","达妮娅","露希尔"]} == {"露西":"衍射 · 佩枪","丽贝卡":"导电 · 佩枪","清宵":"气动 · 迅刀","达妮娅":"热熔 · 音感仪","露希尔":"衍射 · 佩枪"}
    for c in entries.values():
        assert c["type"] and c["pool"] and c["weapon"]
        for field in ("art", "thumb"):
            url = urlparse(c[field])
            assert url.scheme == "https" and url.hostname in ("mc.kurogames.com","img2-tc.tapimg.com")


def test_download(client):
    response = client.get("/wuwa/calendar.ics")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/calendar")
    assert response.headers["content-disposition"].startswith("attachment")
    content = response.content
    assert content.endswith(b"END:VCALENDAR\r\n")
    assert max(len(s) for s in content.split(b"\r\n")) <= 75
    assert b"\n" not in content.replace(b"\r\n", b"")
    unfolded = content.decode().replace("\r\n ", "")
    assert "VALARM" not in unfolded
    rows = re.findall(r"BEGIN:VEVENT\r\n(.*?)END:VEVENT", unfolded, re.S)
    dated = [e for e in w.calendar()["events"] if e["end"] is not None]
    assert len(rows) == len(dated)
    for event, raw in zip(dated, rows):
        record = dict(l.split(":",1) for l in raw.splitlines())
        assert event["title"] in record["SUMMARY"]
        assert event["source"] == record["URL"]
        assert record["UID"] == f"wuwa-{event['id']}@seekplace.cn"
        a, b = (datetime.strptime(record[k],"%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
                for k in ("DTSTART","DTEND"))
        assert a < b and int(b.timestamp()*1000) == event["end"] + 1
        if event["afterUpdate"] or event.get("dateOnly"):
            assert b - a == timedelta(minutes=15)
        else:
            assert int(a.timestamp()*1000) == event["start"]


def test_selected(client):
    response = client.get("/wuwa/calendar.ics", params={"event":"v4-phase2,v4-annual,v4-phase2"})
    assert response.content.count(b"BEGIN:VEVENT") == 2
    assert b"DTSTART:20270114T020000Z" in response.content
    assert b"DTEND:20270201T040000Z" in response.content
    for bad in ["bad","v4-phase1,v4-chapter","v4-compensation","v4-phase1\r\nBEGIN:X"]:
        assert client.get("/wuwa/calendar.ics",params={"event":bad}).status_code == 404
    assert w._escape("a,\n半;\\") == r"a\,\n半\;\\"


def test_safe_news(client):
    item = {"articleId":333,"startTime":"2026-01-01 12:00:00","articleTitle":"公告标题"}
    rows = [item, item, dict(item, articleTitle="<script>"), dict(item,articleId=True),
            dict(item,articleId="https://unrelated.invalid"),dict(item,startTime="2099-01-01 00:00:00")]
    assert w._news_rows(rows) == [item]
    w.NEWS.write_text(json.dumps({"rows":rows,"checked":"2026-12-25 02:00"}))
    assert w.calendar()["news"] == [item]
    assert "/main/news/detail/333" in client.get("/wuwa").text
    w.NEWS.write_text("invalid")
    assert w.calendar()["news"] == w.calendar()["headlines"]


def test_refresh_never_discards_data(client,monkeypatch):
    import httpx
    from contextlib import contextmanager
    rows = [{"articleId":22,"articleTitle":"新版公告","startTime":"2026-11-21 09:00:00"}]
    @contextmanager
    def mock(method,url,**opts):
        assert url == w.MENU and method=="GET" and opts["follow_redirects"] is False
        yield httpx.Response(200,request=httpx.Request(method,url),json={"article":rows})
    monkeypatch.setattr(httpx,"stream",mock)
    assert w.refresh_news() == 1
    old = w.NEWS.read_bytes()
    rows[0]["startTime"]="2026-11-20 00:00:00"
    with pytest.raises(ValueError):
        w.refresh_news()
    rows.clear()
    with pytest.raises(ValueError):
        w.refresh_news()
    assert w.NEWS.read_bytes() == old


def test_signin_and_daily_events():
    events = {e["id"]: e for e in w.calendar()["events"]}
    signins = [events[key] for key in ("v4-login", "v4-shell")]
    assert signins[1]["start"] == events["v4-phase1"]["end"] + 1
    assert signins[0]["end"] == signins[1]["end"]
    for entry in signins:
        assert len(entry["gifts"]) == entry["days"] == 7
        assert entry["table"].startswith("https://nod.wiki/")
    assert [g.get("tickets", 0) for g in signins[0]["gifts"]] == [0, 0, 2, 0, 0, 0, 3]
    assert [g.get("stars", 0) for g in signins[1]["gifts"]] == [200, 0, 300, 0, 300, 0, 0]
    assert events["v4-sim-double"]["end"] == events["v4-photo"]["end"]
    assert events["v4-echo-double"]["end"] == signins[1]["end"]
    for key in ("v4-sim-double", "v4-echo-double"):
        assert events[key]["end"] + 1 - events[key]["start"] == 7 * 86400000
        assert events[key]["daily"] is True
    cal = w.icalendar("v4-sim-double,v4-echo-double,v4-radio")
    assert cal.count(b"BEGIN:VEVENT") == 3 and b"VALARM" not in cal
    assert b"DTSTART:20270106T200000Z" in cal and b"DTEND:20270131T200000Z" in cal
