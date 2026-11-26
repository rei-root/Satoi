"""Сборка сообщений: что уходит в модель, а что нет."""

MODULE = "tests/js/unit/chat-messages.mjs"


def test_page_text_is_not_sent_unless_allowed(js):
    report = js(MODULE, "run")
    without = report["withoutPage"]
    assert [message["role"] for message in without] == ["system", "user"]
    assert "Текст страницы" not in without[0]["text"]
    with_page = report["withPage"]
    assert "Текст страницы" in with_page[0]["text"]


def test_images_are_not_sent_unless_allowed(js):
    report = js(MODULE, "run")
    assert report["withImagesOff"][-1].get("images") == []
    assert len(report["withImages"][-1]["images"]) == 1


def test_history_is_kept_and_the_ask_goes_last(js):
    report = js(MODULE, "run")
    history = report["history"]
    assert [message["role"] for message in history] == [
        "system",
        "user",
        "assistant",
        "user",
    ]
    assert history[-1]["text"] == "второй"


def test_context_payload_follows_the_settings(js):
    report = js(MODULE, "run")
    assert report["payloadWithoutPage"]["text"] == ""
    assert report["payloadWithoutPage"]["images"] == []
    assert report["payloadTextOnly"]["text"].startswith("Текст страницы")
    assert report["payloadTextOnly"]["images"] == []
    assert len(report["payloadWithImages"]["images"]) == 1


def test_actions_are_read_from_the_answer(js):
    report = js(MODULE, "run")
    actions = report["actions"]
    assert len(actions) == 1
    assert actions[0]["type"] == "fill"
    assert actions[0]["target"] == "Email"
    assert report["actionsEmpty"] == []
