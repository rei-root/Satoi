"""Оракул задачи 001-satoi-assistant.

Что утверждает этот файл: расширение существует и ведёт себя так, как
обещано требованиями — панель браузера, пустое состояние без моделей,
привязка модели, чат с потоковым ответом, передача страницы и картинок по
настройкам, поиск в интернете, регион для автозаполнения, два языка и тема.

Файл read-only: он задаёт, что считается готовым, и меняться не должен.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTENSION = ROOT / "extension"
BRIDGE = ROOT / "tests" / "js" / "bridge.mjs"


def call_js(module, fn, args=None):
    """Вызвать функцию кода расширения через node и вернуть результат."""
    payload = {"module": module, "fn": fn, "args": list(args or [])}
    process = subprocess.run(
        ["node", str(BRIDGE)],
        input=json.dumps(payload),
        capture_output=True,
        text=True,
        cwd=str(ROOT),
        check=False,
    )
    if not process.stdout.strip():
        raise AssertionError(f"мост не ответил: {process.stderr}")
    answer = json.loads(process.stdout)
    if not answer.get("ok"):
        raise AssertionError(f"ошибка в коде расширения: {answer.get('error')}")
    return answer.get("result")


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


REQUIRED_FILES = (
    "extension/manifest.json",
    "extension/panel/panel.html",
    "extension/panel/panel.css",
    "extension/src/panel.js",
    "extension/src/models.js",
    "extension/src/page.js",
    "extension/src/chat.js",
    "extension/_locales/en/messages.json",
    "extension/_locales/ru/messages.json",
)


def test_extension_files_exist():
    missing = [name for name in REQUIRED_FILES if not (ROOT / name).exists()]
    assert missing == []


def test_extension_declares_a_browser_sidebar():
    manifest = read_json(EXTENSION / "manifest.json")
    assert manifest["manifest_version"] == 3
    assert manifest["sidebar_action"]["default_panel"] == "panel/panel.html"
    assert manifest["default_locale"] == "en"
    assert manifest["name"] == "__MSG_extensionName__"
    assert "storage" in manifest["permissions"]
    assert "scripting" in manifest["permissions"]
    assert "<all_urls>" in manifest["host_permissions"]


def test_both_languages_are_present_and_equal():
    english = read_json(EXTENSION / "_locales/en/messages.json")
    russian = read_json(EXTENSION / "_locales/ru/messages.json")
    assert set(english) == set(russian)
    assert len(english) > 20
    for entry in english.values():
        assert entry["message"].strip()


def test_panel_markup_carries_no_hardcoded_labels():
    html = (EXTENSION / "panel/panel.html").read_text(encoding="utf-8")
    assert 'type="module"' in html
    without_title = re.sub(r"<title>.*?</title>", "", html, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", without_title)
    assert re.sub(r"\s+", " ", text).strip() == ""


def test_models_start_empty_and_are_bound_by_the_user():
    report = call_js("tests/js/unit/models.mjs", "run")
    assert report["empty"]["ok"] is False
    assert report["valid"]["ok"] is True
    assert report["families"]["claude"] == "claude"
    assert "sk-ant-api03-0123456789" not in report["mask"]


def test_region_limits_what_the_assistant_may_touch():
    report = call_js("tests/js/unit/region.mjs", "run")
    assert report["inside"] is True
    assert report["outside"] is False
    assert report["noRegion"] is False


def test_theme_follows_the_browser_and_language_falls_back_to_english():
    report = call_js("tests/js/unit/settings-theme-locale.mjs", "run")
    assert report["themes"]["autoDark"] == "dark"
    assert report["themes"]["forcedDark"] == "dark"
    assert report["locales"]["unknown"] == "en"
    assert report["defaults"]["locale"] == "en"


def test_requests_carry_the_key_in_the_header_only():
    report = call_js("tests/js/unit/providers.mjs", "run")
    assert report["anthropicUrl"] == "https://api.anthropic.com/messages"
    assert report["openaiUrl"] == "https://gateway.example/v1/chat/completions"
    assert report["anthropicKeyInBody"] is False
    assert report["openaiKeyInBody"] is False


def test_whole_page_is_read_and_images_collected():
    report = call_js("tests/js/integration/page-context.mjs", "run")
    assert report["hasLastParagraph"] is True
    assert report["hasScript"] is False
    assert len(report["images"]) == 2


def test_panel_starts_empty_and_sends_nothing():
    report = call_js("tests/js/e2e/panel-models.mjs", "run")
    assert report["empty"]["options"] == 0
    assert report["empty"]["apiCalls"] == 0
    assert report["bound"]["hasLogo"] is True
    assert report["bound"]["options"] == 1


def test_chat_streams_the_answer_and_keeps_the_conversation():
    report = call_js("tests/js/e2e/panel-chat.mjs", "run")
    assert report["withoutModel"]["apiCalls"] == 0
    texts = [message["text"] for message in report["messages"]]
    assert "Привет, мир" in texts
    assert report["storedConversations"] == 1


def test_settings_switch_language_and_theme():
    report = call_js("tests/js/e2e/panel-settings.mjs", "run")
    assert report["opened"]["settingsHidden"] is False
    assert report["russian"]["settingsTitle"] == "Настройки"
    assert report["russian"]["themeAttribute"] == "dark"


def test_only_fields_inside_the_region_are_filled():
    report = call_js("tests/js/e2e/panel-region.mjs", "run")
    assert report["filled"]["email"] == "user@example.com"
    assert report["filled"]["phone"] == ""
    assert report["cleared"]["stored"] is None


def test_keys_never_reach_synchronised_storage():
    report = call_js("tests/js/integration/store.mjs", "run")
    assert report["syncKeys"] == []
    assert report["keyInSync"] is False


def test_answers_are_rendered_as_markdown():
    report = call_js("tests/js/e2e/panel-markdown.mjs", "run")
    assert report["strongs"] == ["вычеркиваем", "Первый пункт"]
    assert report["orderedItems"] == 2
    assert report["bulletItems"] == 2
    assert report["headings"] == 1
    assert report["codes"] == 1
    assert report["links"] == 1
    assert report["rawMarkers"] is False


def test_failure_is_explained_in_human_language():
    report = call_js("tests/js/e2e/panel-errors.mjs", "run")
    assert report["hasErrorClass"] is True
    assert report["title"].strip()
    assert report["detail"].strip()
    assert report["mentionsStatus"] is False
    assert report["mentionsHttp"] is False
    assert report["mentionsRawKey"] is False
    assert report["sendEnabled"] is True


def test_agent_actions_are_visible_and_commands_are_not():
    report = call_js("tests/js/e2e/panel-actions.mjs", "run")
    assert report["showsTechnicalBlock"] is False
    assert any(
        "погода в городе" in item for item in report["withRegion"]["activities"]
    )
    assert report["withRegion"]["filled"] == "user@example.com"
    assert report["withoutRegion"]["filled"] == ""


def test_region_is_drawn_as_a_rectangle():
    report = call_js("tests/js/e2e/panel-region-rect.mjs", "run")
    drawn = report["drawn"]["region"]
    assert drawn["x"] == 100
    assert drawn["y"] == 100
    assert drawn["width"] == 300
    assert drawn["height"] == 200
    assert "300" in report["drawn"]["status"]


def test_clicking_a_block_selects_the_whole_block():
    report = call_js("tests/js/e2e/panel-region-rect.mjs", "run")
    picked = report["picked"]["region"]
    assert picked["width"] == 500
    assert picked["height"] == 300
    assert picked["x"] == 40
    assert picked["y"] == 60


def test_agent_can_press_an_option_that_is_not_a_field():
    report = call_js("tests/js/e2e/panel-option.mjs", "run")
    assert report["clicks"] == 1
    assert any("Clicked" in item for item in report["activities"])
    assert "```" not in report["body"]


def test_agent_presses_an_option_without_any_markup_hints():
    report = call_js("tests/js/e2e/panel-option.mjs", "run")
    assert report["plain"]["clicks"] == 1
    assert any("Clicked" in item for item in report["plain"]["activities"])


def test_tables_are_rendered_as_tables():
    report = call_js("tests/js/integration/markdown-render.mjs", "run")
    assert report["headers"] == ["Колонка", "Отношение"]
    assert report["rawPipes"] is False


def test_page_functions_work_after_serialization():
    report = call_js("tests/js/integration/serialization.mjs", "run")
    for name, result in report["results"].items():
        assert result["error"] is None, f"{name}: {result['error']}"
    assert report["after"] == {"x": 10, "y": 10, "width": 110, "height": 80}
