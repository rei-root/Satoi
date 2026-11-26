"""Картинки страницы: недоступная картинка не должна превращаться в тишину."""

MODULE = "tests/js/integration/image-context.mjs"


def test_only_available_images_are_sent(js):
    report = js(MODULE, "run")
    assert report["loaded"] == 1
    assert report["loadedAlt"] == "Ок"
    assert report["mediaType"] == "image/png"


def test_skipped_images_are_reported_with_a_reason(js):
    report = js(MODULE, "run")
    assert report["skipped"] == ["unavailable", "unavailable", "unavailable"]


def test_the_number_of_images_is_limited(js):
    report = js(MODULE, "run")
    assert report["limitedLoaded"] == 1
    assert report["limitedSkipped"] == ["limit"]
