"""Оракул задачи 002-brand-icons-and-stop.

Что утверждает этот файл: панель показывает рядом с названием модели
настоящий логотип её семейства, кнопки панели нарисованы иконками владельца,
логотип расширения — новый Satoi, генерацию можно остановить, сообщение можно
переотправить, а под готовым ответом не остаётся «Думаю...».

Файл read-only: он задаёт, что считается готовым, и меняться не должен.
"""

import hashlib
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTENSION = ROOT / "extension"

PANEL_BRAND = "tests/js/e2e/panel-brand.mjs"

# Иконки и логотип расширения — копии файлов, которые владелец прислал
# 2026-12-03: хеш обязан совпадать.
OWNER_FILES = {
    "icons/add.png": "72f624e9395851637a3dfaff2bb7e8f57201b68c53389602375c8c9c41430d73",
    "icons/arrow-down.png": "a5eeddf29e69105a2dfb7edcb6cea2785747003192bc2c7ee0d4fecdcf3aa470",
    "icons/arrow-left.png": "59aabea7e6219dee84b6b2198b0bf05a207109f72825093cf788a4f65f3ce0a8",
    "icons/arrow-right.png": "9d90890e9c8bb1b305a3027ec27a7d0eab992c515134d3a1b7b2e19b0507171b",
    "icons/arrow-up.png": "113da52735a002161c5c2487792493a44198bdad2237e5724eef9fa3de2378a5",
    "icons/cancel.png": "f95fb257905db6e5b8179ffb3f85a2a8e1eb70820803fa144a220ab92346d6e0",
    "icons/refresh.png": "211b67ed11f848355f2ff0b1ac82e51f94663c46dd80cf3def4f367241290b5c",
    "icons/settings.png": "2e40a0825f7cccdfdbe363cf734ad67b85a0f4edec43789ba361f5f0f978dce4",
    "icons/stop.png": "b5cea666fd6b4135f486fc70a94730761b88068e2113c9a0ac8e8b6e29198c3b",
    "icons/trash.png": "cceb4f8196d14bd66efab094ea9cf8eb8cd2aa4382a1731d2ec73495875e9653",
    "icons/satoi.svg": "77d69ed6dddb3c9453e02e026218c3f43a1405f2254c5f6485461e17fa0babd0",
}

# Логотип каждого семейства — свой файл: название модели и файл.
MODEL_LOGOS = {
    "ChatGPT": "chatgpt",
    "Claude": "claude",
    "DeepSeek": "deepseek",
    "Gemini": "gemini",
    "GigaChat": "gigachat",
    "GLM": "glm",
    "Grok": "grok",
    "Kimi": "kimi",
    "Meta": "meta",
    "MiniMax": "minimax",
    "Mistral": "mistral",
    "Qwen": "qwen",
}

# Светлые варианты одноцветных знаков — для тёмной темы.
WHITE_LOGOS = {
    "ChatGPT": "chatgpt-white",
    "Grok": "grok-white",
}


def sha256(path: Path) -> str:
    """Хеш файла."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def png_size(path: Path) -> tuple[int, int]:
    """Размер PNG по его заголовку."""
    with path.open("rb") as handle:
        header = handle.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n", path
    width, height = struct.unpack(">II", header[16:24])
    return width, height


def test_model_menu_shows_the_logo_of_every_family(js):
    report = js(PANEL_BRAND, "run")
    logos = {item["name"]: item for item in report["logos"]}
    for name, filename in MODEL_LOGOS.items():
        assert name in logos, name
        assert logos[name]["src"].endswith(f"assets/ai/{filename}.png"), name
        assert logos[name]["generic"] is False, name


def test_one_colour_families_have_a_light_variant_for_the_dark_theme(js):
    report = js(PANEL_BRAND, "run")
    logos = {item["name"]: item for item in report["logos"]}
    for name, filename in WHITE_LOGOS.items():
        assert logos[name]["darkSrc"].endswith(f"assets/ai/{filename}.png"), name
    assert logos["Claude"]["darkSrc"] == ""


def test_unknown_family_keeps_the_common_sign(js):
    report = js(PANEL_BRAND, "run")
    unknown = [item for item in report["logos"] if item["generic"]]
    assert unknown, report["logos"]


def test_panel_buttons_are_drawn_with_the_icons_of_the_owner(js):
    report = js(PANEL_BRAND, "run")
    icons = report["icons"]
    assert icons["settings"].endswith("icons/settings.png")
    assert icons["close"].endswith("icons/cancel.png")
    assert icons["back"].endswith("icons/arrow-left.png")
    assert icons["trash"].endswith("icons/trash.png")
    assert icons["add"].endswith("icons/add.png")
    assert icons["caret"].endswith("icons/arrow-down.png")
    assert icons["send"].endswith("icons/arrow-up.png")
    assert icons["stop"].endswith("icons/stop.png")


def test_panel_markup_has_no_drawn_icons_left():
    html = (EXTENSION / "panel" / "panel.html").read_text(encoding="utf-8")
    assert "<svg" not in html, "в разметке остались рисованные иконки"
    for name in (
        "settings",
        "cancel",
        "trash",
        "arrow-left",
        "arrow-down",
        "arrow-up",
        "add",
        "stop",
    ):
        assert f"icons/{name}.png" in html, name


def test_icons_of_the_owner_are_copied_without_changes():
    for name, digest in OWNER_FILES.items():
        path = EXTENSION / name
        assert path.exists(), name
        assert sha256(path) == digest, name


def test_extension_logo_is_the_new_satoi_logo():
    svg = EXTENSION / "icons" / "satoi.svg"
    assert svg.exists()
    assert "viewBox" in svg.read_text(encoding="utf-8")
    assert png_size(EXTENSION / "icons" / "satoi.png")[0] == 128
    manifest = json.loads(
        (EXTENSION / "manifest.json").read_text(encoding="utf-8"),
    )
    assert manifest["icons"]["48"] == "icons/satoi.svg"
    assert manifest["sidebar_action"]["default_icon"] == "icons/satoi.svg"


def test_model_logos_are_prepared_for_the_panel_slot():
    for filename in list(MODEL_LOGOS.values()) + list(WHITE_LOGOS.values()):
        path = EXTENSION / "assets" / "ai" / f"{filename}.png"
        assert path.exists(), filename
        width, height = png_size(path)
        assert max(width, height) <= 64, filename


def test_brand_graphics_do_not_bloat_the_package():
    logos = list((EXTENSION / "assets" / "ai").glob("*.png"))
    assert len(logos) >= len(MODEL_LOGOS), len(logos)
    total = sum(
        path.stat().st_size
        for path in logos + list((EXTENSION / "icons").glob("*.png"))
    )
    assert total <= 256 * 1024


def test_model_logos_are_not_recoloured_by_the_panel():
    css = (EXTENSION / "panel" / "panel.css").read_text(encoding="utf-8")
    for rule in css.split("}"):
        if "model-logo" in rule and "filter" in rule:
            raise AssertionError(f"логотип модели перекрашивается: {rule}")


def test_generation_can_be_stopped(js):
    report = js(PANEL_BRAND, "run")
    assert report["stopBefore"]["stopHidden"] is False
    assert report["stopBefore"]["sendHidden"] is True
    after = report["stopAfter"]
    assert after["stopHidden"] is True
    assert after["sendHidden"] is False
    assert "Answer stopped" in after["activities"]
    assert any("Начало" in text for text in after["texts"])


def test_message_can_be_sent_again(js):
    report = js(PANEL_BRAND, "run")
    assert report["resendBefore"]["buttons"] == 1
    assert report["resendBefore"]["calls"] == 1
    assert report["resendBefore"]["messages"] == 2
    after = report["resendAfter"]
    assert after["calls"] == 2
    # Прежний ответ заменяется новым: вопрос в ленте остаётся один.
    assert after["messages"] == 2
    assert sum(1 for text in after["texts"] if text == "Вопрос") == 1
    assert any("Ответ 2" in text for text in after["texts"])
    assert not any("Ответ 1" in text for text in after["texts"])


def test_thinking_indicator_does_not_stay_under_the_answer(js):
    report = js(PANEL_BRAND, "run")
    assert "Thinking..." not in report["resendBefore"]["activities"]
