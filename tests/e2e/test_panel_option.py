"""Ассистент выбирает вариант ответа, который не является полем ввода."""

MODULE = "tests/js/e2e/panel-option.mjs"


def test_option_is_pressed(js):
    report = js(MODULE, "run")
    assert report["clicks"] == 1


def test_press_is_visible_and_technical_block_is_not(js):
    report = js(MODULE, "run")
    assert any("Clicking" in item for item in report["activities"])
    assert any("Clicked" in item for item in report["activities"])
    assert "```" not in report["body"]


def test_plain_option_is_pressed_too(js):
    report = js(MODULE, "run")
    assert report["plain"]["clicks"] == 1
    assert any("Clicked" in item for item in report["plain"]["activities"])
