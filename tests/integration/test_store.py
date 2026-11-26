"""Хранилище: данные лежат локально, синхронизации нет."""

MODULE = "tests/js/integration/store.mjs"


def test_settings_and_models_survive_a_roundtrip(js):
    report = js(MODULE, "run")
    assert report["settings"]["sendPage"] is True
    assert report["settings"]["theme"] == "dark"
    assert report["settings"]["regionRadius"] == 250
    assert report["models"][0]["name"] == "Claude"
    assert report["activeModelId"] == "m1"
    assert report["region"] == {"x": 10, "y": 20, "radius": 300}


def test_nothing_is_written_to_sync_storage(js):
    report = js(MODULE, "run")
    assert report["syncKeys"] == []
    assert report["keyInSync"] is False
    assert report["apiKeyStoredLocally"] is True
    assert "settings" in report["localKeys"]
