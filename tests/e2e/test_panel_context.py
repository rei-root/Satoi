"""Контекст страницы и переключение между моделями."""

MODULE = "tests/js/e2e/panel-context.mjs"


def test_both_models_are_in_the_menu_and_the_active_one_is_marked(js):
    report = js(MODULE, "run")
    menu = report["menu"]
    assert menu["options"] == 2
    assert menu["names"] == ["First", "Second"]
    assert menu["selected"] == ["Second"]


def test_switching_the_model_changes_the_addressee(js):
    report = js(MODULE, "run")
    assert report["withoutPage"]["url"] == "https://first.example/v1/chat/completions"
    assert report["withPage"]["url"] == "https://first.example/v1/chat/completions"


def test_page_text_is_not_sent_while_the_option_is_off(js):
    report = js(MODULE, "run")
    assert report["withoutPage"]["systemMentionsPage"] is False


def test_page_text_is_sent_once_the_option_is_on(js):
    report = js(MODULE, "run")
    assert report["withPage"]["systemMentionsPage"] is True
    assert report["withPage"]["userContent"] == "со страницей"


def test_images_are_sent_only_with_their_own_option(js):
    report = js(MODULE, "run")
    assert report["withImages"]["parts"] == ["text", "image_url"]
