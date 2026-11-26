"""Панель: пустое состояние, привязка модели, меню, логотип."""

MODULE = "tests/js/e2e/panel-models.mjs"


def test_empty_state_has_no_models_and_no_requests(js):
    report = js(MODULE, "run")
    empty = report["empty"]
    assert empty["options"] == 0
    assert empty["name"] == "No models yet"
    assert empty["notice"] == "Welcome to Satoi."
    assert empty["apiCalls"] == 0


def test_bound_model_shows_in_the_menu_with_its_logo(js):
    report = js(MODULE, "run")
    bound = report["bound"]
    assert bound["name"] == "Claude"
    assert bound["hasLogo"] is True
    assert bound["options"] == 1
    assert bound["formHidden"] is True
    assert bound["stored"] == 1
    assert bound["active"]


def test_invalid_binding_is_refused_and_changes_nothing(js):
    report = js(MODULE, "run")
    invalid = report["invalid"]
    assert invalid["error"] == "Enter a display name."
    assert invalid["stored"] == 1


def test_api_key_is_only_shown_masked_in_the_list(js):
    report = js(MODULE, "run")
    title = report["bound"]["optionTitle"]
    assert "sk-ant-api03-0123456789" not in title
    assert "sk-a…6789" in title


def test_model_can_be_removed_from_the_menu(js):
    report = js(MODULE, "run")
    removed = report["removed"]
    assert removed["options"] == 0
    assert removed["name"] == "No models yet"
    assert removed["stored"] == 0
    assert removed["removeHidden"] is True


def test_menu_item_adds_a_model(js):
    report = js(MODULE, "run")
    assert report["addFromMenu"]["formVisible"] is True
    assert report["addFromMenu"]["menuClosed"] is True
