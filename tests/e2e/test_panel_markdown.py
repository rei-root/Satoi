"""Показ ответа: разметка превращается в элементы."""

MODULE = "tests/js/e2e/panel-markdown.mjs"


def test_markdown_is_rendered(js):
    report = js(MODULE, "run")
    assert report["strongs"] == ["вычеркиваем", "Первый пункт"]
    assert report["orderedItems"] == 2
    assert report["bulletItems"] == 2
    assert report["headings"] == 1
    assert report["codes"] == 1
    assert report["links"] == 1


def test_raw_markup_is_not_shown(js):
    report = js(MODULE, "run")
    assert report["rawMarkers"] is False
    assert "**" not in report["text"]
