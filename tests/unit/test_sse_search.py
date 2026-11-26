"""Поток ответа и поисковый запрос."""

MODULE = "tests/js/unit/sse-search.mjs"


def test_sse_stream_is_split_into_events(js):
    report = js(MODULE, "run")
    events = report["events"]
    assert len(events) == 2
    assert events[0]["data"] == '{"choices":[{"delta":{"content":"При"}}]}'
    assert events[1]["event"] == "done"
    assert events[1]["data"] == "[DONE]"


def test_empty_and_comment_blocks_yield_nothing(js):
    report = js(MODULE, "run")
    assert report["emptyBlock"] is None
    assert report["commentBlock"] is None
    assert report["block"]["data"] == '{"a":1}'


def test_search_url_points_at_the_configured_service(js):
    report = js(MODULE, "run")
    assert report["searchUrl"].startswith("https://api.duckduckgo.com/?")
    assert "q=%D0%BF%D0%BE%D0%B3%D0%BE%D0%B4%D0%B0" in report["searchUrl"]
    assert report["customSearchUrl"].startswith(
        "https://search.example/find?q="
    )
    assert report["emptyQueryThrows"] is True


def test_search_results_are_normalized(js):
    report = js(MODULE, "run")
    duckduckgo = report["duckduckgo"]
    assert duckduckgo[0]["url"] == "https://example.com/weather"
    assert duckduckgo[0]["snippet"] == "Солнечно"
    assert duckduckgo[1]["url"] == "https://example.com/wind"
    assert report["custom"][0]["title"] == "Заголовок"
    assert "example.com" in report["formatted"]


def test_own_search_service_is_called_with_its_key(js):
    report = js(MODULE, "run")
    custom = report["customSearch"]
    call = custom["calls"][0]
    assert call["url"].startswith("https://search.example/find?q=")
    assert call["init"]["headers"]["Authorization"] == "Bearer search-secret"
    assert custom["results"][0]["title"] == "Заголовок"
