"""Настройки, тема и локализация."""

MODULE = "tests/js/unit/settings-theme-locale.mjs"


def test_settings_default_to_nothing_leaving_the_machine(js):
    report = js(MODULE, "run")
    defaults = report["defaults"]
    assert defaults["sendPage"] is False
    assert defaults["sendImages"] is False
    assert defaults["webSearch"] is False
    assert defaults["autofill"] is False
    assert defaults["locale"] == "en"
    assert defaults["theme"] == "auto"


def test_region_radius_is_clamped(js):
    report = js(MODULE, "run")
    assert report["radiusTooSmall"] == report["radiusBounds"]["min"]
    assert report["radiusTooBig"] == report["radiusBounds"]["max"]
    assert report["radiusNotNumber"] == report["defaults"]["regionRadius"]


def test_theme_follows_browser_until_forced(js):
    report = js(MODULE, "run")
    themes = report["themes"]
    assert themes["autoDark"] == "dark"
    assert themes["autoLight"] == "light"
    assert themes["forcedDark"] == "dark"
    assert themes["forcedLight"] == "light"
    assert themes["unknown"] == "dark"
    assert themes["normalized"] == "auto"


def test_locale_falls_back_to_english(js):
    report = js(MODULE, "run")
    locales = report["locales"]
    assert locales["ru"] == "ru"
    assert locales["en"] == "en"
    assert locales["unknown"] == "en"
    assert locales["empty"] == "en"


def test_message_substitution_keeps_unknown_names(js):
    report = js(MODULE, "run")
    assert report["substitute"] == "Region 10 of 20"
    assert report["substituteUnknown"] == "Region 10 of {{y}}"
    assert report["translate"] == "Hello Bob"
    assert report["translateMissing"] == "missing"


def test_labels_survive_unreachable_locale_files(js):
    report = js(MODULE, "run")
    fallback = report["localeFallback"]
    assert fallback["locale"] == "ru"
    assert fallback["text"] == "fallback:appTitle"
