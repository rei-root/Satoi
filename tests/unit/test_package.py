"""Состав расширения: манифест, локализация, границы объёма."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTENSION = ROOT / "extension"


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_manifest_declares_sidebar_panel():
    manifest = read_json(EXTENSION / "manifest.json")
    assert manifest["manifest_version"] == 3
    assert manifest["sidebar_action"]["default_panel"] == "panel/panel.html"
    assert manifest["default_locale"] == "en"
    assert manifest["name"] == "__MSG_extensionName__"
    assert manifest["sidebar_action"]["default_title"] == "__MSG_sidebarTitle__"


def test_manifest_requests_only_needed_permissions():
    manifest = read_json(EXTENSION / "manifest.json")
    assert "storage" in manifest["permissions"]
    assert "scripting" in manifest["permissions"]
    for forbidden in ("theme", "contextMenus", "tabs", "downloads", "webRequest"):
        assert forbidden not in manifest["permissions"]


def test_both_locales_carry_the_same_keys():
    english = read_json(EXTENSION / "_locales/en/messages.json")
    russian = read_json(EXTENSION / "_locales/ru/messages.json")
    assert set(english) == set(russian)
    assert len(english) > 20
    for key, entry in english.items():
        assert entry["message"].strip()
        assert russian[key]["message"].strip()


def test_panel_markup_holds_no_hardcoded_labels():
    html = (EXTENSION / "panel/panel.html").read_text(encoding="utf-8")
    without_title = re.sub(r"<title>.*?</title>", "", html, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", without_title)
    assert re.sub(r"\s+", " ", text).strip() == ""


def test_every_label_used_by_the_panel_exists_in_locales():
    source = (EXTENSION / "src/panel.js").read_text(encoding="utf-8")
    used = set(re.findall(r'(?<![A-Za-z0-9_$.])t\("([A-Za-z0-9_]+)"', source))
    assert used
    english = read_json(EXTENSION / "_locales/en/messages.json")
    russian = read_json(EXTENSION / "_locales/ru/messages.json")
    missing_en = sorted(used - set(english))
    missing_ru = sorted(used - set(russian))
    assert missing_en == []
    assert missing_ru == []


def test_excluded_capabilities_are_absent_from_the_source():
    sources = sorted((EXTENSION / "src").rglob("*.js"))
    joined = "\n".join(path.read_text(encoding="utf-8") for path in sources)
    for forbidden in (
        "browser_style",
        "tabs.executeScript",
        "tabs.captureVisibleTab",
        "contextMenus",
        "browser.theme",
    ):
        assert forbidden not in joined
