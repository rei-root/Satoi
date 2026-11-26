"""Регион: круг, внутри которого ассистент вправе действовать."""

MODULE = "tests/js/unit/region.mjs"


def test_point_inside_region_is_allowed(js):
    report = js(MODULE, "run")
    assert report["inside"] is True
    assert report["onEdge"] is True


def test_point_outside_region_is_forbidden(js):
    report = js(MODULE, "run")
    assert report["outside"] is False
    assert report["outsideDiagonal"] is True


def test_without_region_nothing_is_allowed(js):
    report = js(MODULE, "run")
    assert report["noRegion"] is False
    assert report["zeroRadius"] is False
