"""Протоколы провайдеров: адрес, заголовки, тело запроса, инструмент поиска."""

MODULE = "tests/js/unit/providers.mjs"


def test_anthropic_request_shape(js):
    report = js(MODULE, "run")
    assert report["anthropicUrl"] == "https://api.anthropic.com/messages"
    headers = report["anthropicHeaders"]
    assert headers["x-api-key"] == "sk-ant-api03-0123456789"
    assert report["anthropicAuthorization"] == "Bearer sk-ant-api03-0123456789"
    assert headers["anthropic-version"]
    body = report["anthropicBody"]
    assert body["model"] == "claude-sonnet-4-5"
    assert body["system"] == "system text"
    assert [message["role"] for message in body["messages"]] == ["user"]


def test_openai_request_shape(js):
    report = js(MODULE, "run")
    assert report["openaiUrl"] == "https://gateway.example/v1/chat/completions"
    headers = report["openaiHeaders"]
    assert headers["Authorization"] == "Bearer sk-ant-api03-0123456789"
    body = report["openaiBody"]
    assert body["model"] == "gpt-4o"
    assert body["stream"] is True


def test_api_key_stays_in_the_header_only(js):
    report = js(MODULE, "run")
    assert report["anthropicKeyInBody"] is False
    assert report["openaiKeyInBody"] is False


def test_unknown_provider_falls_back_to_openai_protocol(js):
    report = js(MODULE, "run")
    assert report["adapterFallback"] == "openai"
    assert report["adapterAnthropic"] == "anthropic"


def test_web_search_tool_is_offered_only_when_enabled(js):
    report = js(MODULE, "run")
    assert report["nativeSearch"]["anthropic"] is True
    assert report["nativeSearch"]["openai"] is False
    assert report["tools"]["anthropic"][0]["type"] == "web_search_20250305"
    assert report["tools"]["openai"][0]["function"]["name"] == "web_search"
    assert report["tools"]["off"] == []
