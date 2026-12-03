"""Ошибка модели: пользователь видит причину человеческим языком."""

MODULE = "tests/js/e2e/panel-errors.mjs"


def test_failure_is_shown_as_a_separate_message(js):
    report = js(MODULE, "run")
    assert report["hasErrorClass"] is True
    assert report["title"].strip()
    assert report["detail"].strip()


def test_technical_details_are_not_shown(js):
    report = js(MODULE, "run")
    assert report["mentionsStatus"] is False
    assert report["mentionsHttp"] is False
    assert report["mentionsRawKey"] is False


def test_the_panel_stays_usable_after_a_failure(js):
    report = js(MODULE, "run")
    assert report["sendEnabled"] is True
    # Индикатор мысли живёт, пока ответа нет: после отказа он тоже исчезает.
    assert "Thinking..." not in report["activityItems"]
