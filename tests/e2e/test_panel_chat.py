"""Чат в панели: отправка, потоковый ответ, работа без модели."""

MODULE = "tests/js/e2e/panel-chat.mjs"


def test_without_a_model_no_request_leaves_the_machine(js):
    report = js(MODULE, "run")
    without_model = report["withoutModel"]
    assert without_model["apiCalls"] == 0
    assert "No model is bound." in without_model["messages"][0]["text"]


def test_answer_is_shown_in_the_tape(js):
    report = js(MODULE, "run")
    texts = [message["text"] for message in report["messages"]]
    assert "Привет, мир" in texts
    assert "Ещё вопрос" in texts


def test_request_goes_to_the_bound_model(js):
    report = js(MODULE, "run")
    assert report["requestUrl"] == "https://gateway.example/v1/chat/completions"
    assert report["requestHeaders"]["Authorization"] == "Bearer sk-test-key"
    assert report["requestBody"]["model"] == "gpt-4o"
    assert report["keyInBody"] is False


def test_conversation_is_kept(js):
    report = js(MODULE, "run")
    assert report["storedConversations"] == 1


def test_panel_stays_usable_while_the_answer_is_pending(js):
    report = js(MODULE, "run")
    during = report["duringRequest"]
    assert during["settingsOpened"] is True
    assert during["sendDisabled"] is True
    assert during["composerCleared"] is True
