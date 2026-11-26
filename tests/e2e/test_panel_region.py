"""Регион и автозаполнение: круг на странице и заполнение только внутри него."""

MODULE = "tests/js/e2e/panel-region.mjs"


def test_region_is_picked_and_visible(js):
    report = js(MODULE, "run")
    region = report["region"]
    assert region["stored"]["x"] == 100
    assert region["stored"]["y"] == 100
    assert region["stored"]["radius"] == 60
    assert region["overlay"] is True
    assert "radius 60 px" in region["status"]


def test_only_the_field_inside_the_region_is_filled(js):
    report = js(MODULE, "run")
    filled = report["filled"]
    assert filled["email"] == "user@example.com"
    assert filled["phone"] == ""


def test_region_can_be_cleared(js):
    report = js(MODULE, "run")
    assert report["cleared"]["stored"] is None
    assert report["cleared"]["overlay"] is False
