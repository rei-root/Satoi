"""Регион прямоугольником: рисуется мышью или выбирается блоком."""

MODULE = "tests/js/e2e/panel-region-rect.mjs"


def test_region_is_drawn_by_dragging(js):
    report = js(MODULE, "run")
    drawn = report["drawn"]
    assert drawn["region"] == {"x": 100, "y": 100, "width": 300, "height": 200}
    assert "300×200" in drawn["status"]


def test_clicking_selects_the_whole_block(js):
    report = js(MODULE, "run")
    picked = report["picked"]
    assert picked["region"] == {"x": 40, "y": 60, "width": 500, "height": 300}
    assert "500×300" in picked["status"]
