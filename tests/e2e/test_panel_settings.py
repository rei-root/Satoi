"""Настройки: отдельный экран, переключатели, язык, тема."""

MODULE = "tests/js/e2e/panel-settings.mjs"


def test_settings_open_as_a_separate_screen(js):
    report = js(MODULE, "run")
    assert report["closed"]["settingsHidden"] is True
    assert report["opened"]["settingsHidden"] is False
    assert report["opened"]["chatHidden"] is True
    assert report["opened"]["title"] == "Settings"


def test_toggles_are_saved(js):
    report = js(MODULE, "run")
    settings = report["storedSettings"]
    assert settings["sendPage"] is True
    assert settings["sendImages"] is True
    assert settings["webSearch"] is True
    assert settings["autofill"] is False


def test_search_service_is_configurable(js):
    report = js(MODULE, "run")
    settings = report["storedSettings"]
    assert settings["searchEndpoint"] == "https://search.example/find"
    assert settings["searchKey"] == "search-secret"


def test_language_switches_to_russian_and_back(js):
    report = js(MODULE, "run")
    russian = report["russian"]
    assert russian["settingsTitle"] == "Настройки"
    assert russian["sendPageLabel"] == "Передавать ассистенту всю страницу"
    assert russian["language"] == "ru"
    assert report["englishTitle"] == "Settings"


def test_theme_follows_the_browser_until_forced(js):
    report = js(MODULE, "run")
    assert report["russian"]["themeAttribute"] == "dark"
    assert report["russian"]["themeMode"] == "dark"
