"""Регион и автозаполнение: круг на странице и заполнение только внутри него."""

MODULE = "tests/js/e2e/panel-region.mjs"


def test_region_is_picked_and_visible(js):
    report = js(MODULE, "run")
    region = report["region"]
    assert region["stored"]["x"] == 50
    assert region["stored"]["y"] == 50
    assert region["stored"]["width"] == 350
    assert region["stored"]["height"] == 350
    assert region["overlay"] is True
    assert "350×350" in region["status"]


def test_only_the_field_inside_the_region_is_filled(js):
    report = js(MODULE, "run")
    filled = report["filled"]
    assert filled["email"] == "user@example.com"
    assert filled["phone"] == ""


def test_region_can_be_cleared(js):
    report = js(MODULE, "run")
    assert report["cleared"]["stored"] is None
    assert report["cleared"]["overlay"] is False
