"""Содержимое страницы: текст целиком, картинки, поля."""

MODULE = "tests/js/integration/page-context.mjs"


def test_whole_page_text_is_read_not_only_the_visible_part(js):
    report = js(MODULE, "run")
    assert report["hasFirstParagraph"] is True
    assert report["hasLastParagraph"] is True
    assert "5000" not in report["text"]
    assert report["title"] == "Документ"
    assert report["url"] == "https://example.com/doc"


def test_scripts_and_hidden_text_are_not_page_text(js):
    report = js(MODULE, "run")
    assert report["hasScript"] is False
    assert report["hasHidden"] is False


def test_navigation_text_is_part_of_the_page(js):
    report = js(MODULE, "run")
    assert report["hasNav"] is True


def test_images_are_collected_with_alt_text(js):
    report = js(MODULE, "run")
    assert len(report["images"]) == 2
    assert report["images"][0]["alt"] == "Первая"
    assert report["images"][0]["src"] == "https://example.com/one.png"


def test_fields_are_collected_with_selectors_and_labels(js):
    report = js(MODULE, "run")
    labels = [field["label"] for field in report["fields"]]
    assert "Email" in labels
    assert any("Отправить" in label for label in labels)
    assert any(field["selector"] == "#email" for field in report["fields"])
    assert all(label.count("email") <= 1 for label in labels)


def test_filling_a_field_sets_the_value(js):
    report = js(MODULE, "run")
    assert report["filledValue"] == "user@example.com"
    assert len(report["applied"]["applied"]) == 2
    assert report["applied"]["rejected"] == []
