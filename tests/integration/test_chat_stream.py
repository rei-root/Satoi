"""Разговор с моделью: потоковый ответ и вызов инструмента поиска."""

MODULE = "tests/js/integration/chat-stream.mjs"


def test_answer_arrives_in_pieces(js):
    report = js(MODULE, "run")
    assert report["deltas"] == ["Смотрю.", "Солнечно."]
    assert report["text"] == "Смотрю.Солнечно."


def test_search_tool_is_offered_and_executed(js):
    report = js(MODULE, "run")
    assert report["toolNames"] == ["web_search"]
    assert report["statusKinds"] == ["search"]
    assert report["statusQueries"] == ["погода"]
    assert any("duckduckgo" in url for url in report["callUrls"])
    assert report["toolResultInSecondBody"] is True


def test_request_carries_the_tool_definition(js):
    report = js(MODULE, "run")
    body = report["firstBody"]
    assert body["stream"] is True
    assert body["tool_choice"] == "auto"
    assert body["tools"][0]["function"]["name"] == "web_search"
    assert body["messages"][-1]["role"] == "user"
    assert body["messages"][-1]["content"] == "какая погода?"
