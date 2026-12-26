"""测试环境隔离：服务器上的 .env 会被 app.config 读进环境变量，测试里统一清空。"""
import pytest

ISOLATED_VARS = (
    "LLM_API_KEY",
    "LLM_BASE_URL",
    "LLM_MODEL",
    "AI_CHAT_MODE",
    "AI_DAILY_LIMIT_PER_USER",
    "AI_DAILY_LIMIT_PER_GROUP",
    "AI_DAILY_LIMIT_TOTAL",
    "AI_MIN_INTERVAL_SECONDS",
    "SMTP_HOST",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "MAIL_TO",
    "WECOM_WEBHOOK",
    "QQ_APPID",
    "QQ_APPSECRET",
    "WEB_USER",
    "WEB_PASSWORD",
    "DETAIL_ENABLED",
    "AUDIENCE",
    "PERSONA",
    "PERSONA_LEVEL",
    "PROJECT_SUBMIT_KEY",
    "PROJECTS_NO_FETCH",
)


@pytest.fixture(autouse=True)
def isolate_env(monkeypatch):
    for name in ISOLATED_VARS:
        monkeypatch.delenv(name, raising=False)
    yield

@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "test.db"))
    from app import db

    conn = db.connect()
    db.init_db(conn)
    db.upsert_source(conn, "whu_main", "官网通知公告", "university",
                     "https://www.whu.edu.cn/tzgg.htm", 70, True, 20)
    db.save_notice(conn, {
        "source_code": "whu_main",
        "url": "https://www.whu.edu.cn/info/1/2.htm",
        "url_hash": "abc123",
        "title": "关于本科生选课的通知",
        "title_norm": "关于本科生选课的通知",
        "published_at": "2026-11-20",
        "category": "教务",
        "summary": "请在规定时间内完成选课",
        "content_md": "正文内容",
        "content_hash": "h1",
        "audience": ["本科生"],
        "action_items": ["按时选课"],
        "deadline_date": "2026-12-01",
        "importance": 80,
    })
    db.save_notice(conn, {
        "source_code": "whu_main",
        "url": "https://www.whu.edu.cn/info/1/3.htm",
        "url_hash": "def456",
        "title": "关于奖学金评选的通知",
        "title_norm": "关于奖学金评选的通知",
        "published_at": "2026-10-15",
        "category": "奖助",
        "summary": "奖学金开始评选",
        "content_md": "正文",
        "content_hash": "h2",
        "audience": [],
        "action_items": [],
        "deadline_date": None,
        "importance": 60,
    })
    conn.close()

    from app.web import app
    from fastapi.testclient import TestClient

    return TestClient(app)

