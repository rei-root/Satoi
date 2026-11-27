"""Функции страницы должны работать после сериализации — как в браузере."""

MODULE = "tests/js/integration/serialization.mjs"


def test_page_functions_survive_serialization(js):
    report = js(MODULE, "run")
    for name, result in report["results"].items():
        assert result["error"] is None, f"{name}: {result['error']}"


def test_region_picker_completes_with_serialized_functions(js):
    report = js(MODULE, "run")
    assert report["before"] is None
    assert report["after"] == {"x": 10, "y": 10, "width": 110, "height": 80}
