"""Видимость действий ассистента."""

MODULE = "tests/js/e2e/panel-actions.mjs"


def test_search_and_fill_are_visible(js):
    report = js(MODULE, "run")
    activities = report["withRegion"]["activities"]
    assert any("погода в городе" in item for item in activities)
    assert any("Filling in" in item for item in activities)
    assert any("Filled in" in item for item in activities)


def test_technical_commands_are_hidden_from_the_user(js):
    report = js(MODULE, "run")
    assert report["showsTechnicalBlock"] is False
    assert "```" not in report["withRegion"]["body"]


def test_field_inside_the_region_is_filled(js):
    report = js(MODULE, "run")
    assert report["withRegion"]["filled"] == "user@example.com"


def test_without_a_region_the_field_is_left_alone_and_the_reason_is_shown(js):
    report = js(MODULE, "run")
    assert report["withoutRegion"]["filled"] == ""
    assert any("region" in item for item in report["withoutRegion"]["activities"])
