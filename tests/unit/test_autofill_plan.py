"""План действий: что разрешено внутри региона и что отклонено."""

MODULE = "tests/js/unit/autofill-plan.mjs"


def test_field_inside_region_is_allowed(js):
    report = js(MODULE, "run")
    plan = report["insidePlan"]
    assert len(plan["apply"]) == 1
    assert plan["apply"][0]["selector"] == "#email"
    assert plan["apply"][0]["value"] == "user@example.com"
    assert len(plan["rejected"]) == 1
    assert plan["rejected"][0]["reason"] == "outside_region"


def test_click_inside_region_is_allowed(js):
    report = js(MODULE, "run")
    plan = report["clickInside"]
    assert len(plan["apply"]) == 1
    assert plan["apply"][0]["type"] == "click"
    assert plan["rejected"] == []


def test_without_region_nothing_is_applied(js):
    report = js(MODULE, "run")
    plan = report["withoutRegion"]
    assert plan["apply"] == []
    assert plan["rejected"][0]["reason"] == "no_region"


def test_unknown_field_is_reported(js):
    report = js(MODULE, "run")
    plan = report["unknownField"]
    assert plan["apply"] == []
    assert plan["rejected"][0]["reason"] == "not_found"


def test_field_is_found_by_visible_name(js):
    report = js(MODULE, "run")
    assert report["matchExact"] == "1"
    assert report["matchPartial"] == "1"
    assert report["matchMissing"] is None


def test_field_is_found_by_its_number(js):
    report = js(MODULE, "run")
    assert report["matchByIndex"] == "1"
    assert report["matchByIndexEnglish"] == "1"
    assert report["matchByIndexAlone"] == "0"
    assert report["matchByIndexOutOfRange"] is None
    assert report["matchByIndexWithoutWord"] is None


def test_option_that_is_not_a_field_is_clicked(js):
    report = js(MODULE, "run")
    assert report["choicePlan"]["apply"][0]["type"] == "click"
    assert report["radioPlan"]["apply"][0]["type"] == "click"
    assert report["choosePlan"]["apply"][0]["type"] == "click"


def test_text_field_is_still_filled(js):
    report = js(MODULE, "run")
    assert report["editablePlan"]["apply"][0]["type"] == "fill"
    assert report["editablePlan"]["apply"][0]["value"] == "a@b.c"


def test_option_is_found_by_its_own_text(js):
    report = js(MODULE, "run")
    assert report["plainOptionMatch"]["id"] == "0"
    assert report["ownTextWins"]["id"] == "1"
