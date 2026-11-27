"""Разбор разметки ответа."""

MODULE = "tests/js/unit/markdown.mjs"


def test_blocks_are_recognised(js):
    report = js(MODULE, "run")
    assert report["types"] == [
        "paragraph",
        "list",
        "list",
        "heading",
        "quote",
        "rule",
        "code",
    ]


def test_heading_and_list_are_parsed(js):
    report = js(MODULE, "run")
    assert report["heading"]["level"] == 3
    assert report["heading"]["text"] == "Заголовок"
    assert report["list"]["ordered"] is True
    assert report["list"]["items"][0] == "**Первый пункт** — текст"
    assert report["list"]["items"][1] == "Второй пункт"


def test_code_and_quote_are_parsed(js):
    report = js(MODULE, "run")
    assert report["code"]["language"] == "js"
    assert report["code"]["text"] == "const a = 1;"
    assert report["quote"]["blocks"][0]["text"] == "цитата"
    assert report["ruleCount"] == 1


def test_inline_constructs_are_recognised(js):
    report = js(MODULE, "run")
    kinds = [token["type"] for token in report["inline"]]
    assert "strong" in kinds
    assert "em" in kinds
    assert "code" in kinds
    assert "link" in kinds
    assert report["inlinePlain"] == [{"type": "text", "value": "обычный текст"}]


def test_underscores_inside_words_are_not_italics(js):
    report = js(MODULE, "run")
    assert len(report["inlineEscape"]) == 1
    assert report["inlineEscape"][0]["type"] == "text"
    assert report["inlineEscape"][0]["value"] == "a_b_c не курсив"


def test_table_is_parsed_into_cells(js):
    report = js(MODULE, "run")
    table = report["table"]
    assert table["header"] == ["Колонка", "Отношение"]
    assert table["rows"] == [["соль", "гидролиз"], ["NaNO₃", "соль"]]
    assert table["alignments"] == [None, "center"]
