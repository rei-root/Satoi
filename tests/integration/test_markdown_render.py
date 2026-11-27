"""Отрисовка разметки в DOM."""

MODULE = "tests/js/integration/markdown-render.mjs"


def test_markdown_becomes_elements(js):
    report = js(MODULE, "run")
    assert report["strongs"] == ["жирный"]
    assert report["ordered"] == 1
    assert report["bullets"] == 1
    assert report["heading"] == "Заголовок"
    assert report["quote"] == "цитата"
    assert report["code"] == "const a = 1;"
    assert report["pre"] == "const a = 1;"


def test_links_are_safe_and_open_in_a_new_tab(js):
    report = js(MODULE, "run")
    assert report["link"] == "https://example.com"
    assert report["linkTarget"] == "noopener noreferrer"


def test_no_raw_markup_leaks_into_the_page(js):
    report = js(MODULE, "run")
    assert report["rawHtml"] is False


def test_table_becomes_a_table(js):
    report = js(MODULE, "run")
    assert report["headers"] == ["Колонка", "Отношение"]
    assert report["cells"] == ["соль", "гидролиз", "NaNO₃", "соль"]
    assert report["centered"] == "center"
    assert report["rawPipes"] is False
