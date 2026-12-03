"""Панель: логотипы семейств, иконки кнопок, остановка и переотправка."""

MODULE = "tests/js/e2e/panel-brand.mjs"

EXPECTED_LOGOS = {
    "ChatGPT": "assets/ai/chatgpt.png",
    "Claude": "assets/ai/claude.png",
    "DeepSeek": "assets/ai/deepseek.png",
    "Gemini": "assets/ai/gemini.png",
    "GigaChat": "assets/ai/gigachat.png",
    "GLM": "assets/ai/glm.png",
    "Grok": "assets/ai/grok.png",
    "Kimi": "assets/ai/kimi.png",
    "Meta": "assets/ai/meta.png",
    "MiniMax": "assets/ai/minimax.png",
    "Mistral": "assets/ai/mistral.png",
    "Qwen": "assets/ai/qwen.png",
}


def test_every_model_shows_the_logo_of_its_family(js):
    report = js(MODULE, "run")
    logos = {item["name"]: item for item in report["logos"]}
    for name, path in EXPECTED_LOGOS.items():
        assert name in logos, name
        assert logos[name]["src"].endswith(path), name
        assert logos[name]["generic"] is False, name


def test_one_colour_families_have_a_light_variant_for_the_dark_theme(js):
    report = js(MODULE, "run")
    logos = {item["name"]: item for item in report["logos"]}
    assert logos["ChatGPT"]["darkSrc"].endswith("assets/ai/chatgpt-white.png")
    assert logos["Grok"]["darkSrc"].endswith("assets/ai/grok-white.png")
    assert logos["Claude"]["darkSrc"] == ""


def test_unknown_family_shows_the_common_sign(js):
    report = js(MODULE, "run")
    unknown = [
        item for item in report["logos"] if item["name"] == "Своя модель"
    ]
    assert unknown, report["logos"]
    assert unknown[0]["generic"] is True
    assert unknown[0]["src"] == ""


def test_panel_buttons_use_the_icons_of_the_owner(js):
    report = js(MODULE, "run")
    icons = report["icons"]
    assert icons["settings"].endswith("icons/settings.png")
    assert icons["close"].endswith("icons/cancel.png")
    assert icons["back"].endswith("icons/arrow-left.png")
    assert icons["trash"].endswith("icons/trash.png")
    assert icons["add"].endswith("icons/add.png")
    assert icons["caret"].endswith("icons/arrow-down.png")
    assert icons["send"].endswith("icons/arrow-up.png")
    assert icons["stop"].endswith("icons/stop.png")


def test_generation_can_be_stopped(js):
    report = js(MODULE, "run")
    before = report["stopBefore"]
    assert before["stopHidden"] is False
    assert before["sendHidden"] is True
    after = report["stopAfter"]
    assert after["stopHidden"] is True
    assert after["sendHidden"] is False
    assert "Answer stopped" in after["activities"]
    assert any("Начало" in text for text in after["texts"])


def test_message_can_be_sent_again(js):
    report = js(MODULE, "run")
    before = report["resendBefore"]
    assert before["buttons"] == 1
    assert before["calls"] == 1
    assert before["messages"] == 2
    after = report["resendAfter"]
    assert after["calls"] == 2
    # Прежний ответ заменяется новым: вопрос в ленте остаётся один.
    assert after["messages"] == 2
    assert sum(1 for text in after["texts"] if text == "Вопрос") == 1
    assert any("Ответ 2" in text for text in after["texts"])
    assert not any("Ответ 1" in text for text in after["texts"])


def test_thinking_indicator_does_not_stay_under_the_answer(js):
    report = js(MODULE, "run")
    activities = report["resendBefore"]["activities"]
    assert "Thinking..." not in activities


def test_owners_answers_of_the_second_round_are_honoured(js):
    report = js(MODULE, "run")
    # Кнопка добавления модели: и иконка, и подпись.
    assert report["icons"]["add"].endswith("icons/add.png")
    assert report["addLabel"].strip()
    # Переотправка заменяет прежний ответ новым.
    assert report["resendAfter"]["messages"] == report["resendBefore"]["messages"]
    assert any("Ответ 2" in text for text in report["resendAfter"]["texts"])
    assert not any("Ответ 1" in text for text in report["resendAfter"]["texts"])
    # У одноцветных знаков есть светлый вариант для тёмной темы.
    logos = {item["name"]: item for item in report["logos"]}
    assert logos["ChatGPT"]["darkSrc"].endswith("assets/ai/chatgpt-white.png")
    assert logos["Grok"]["darkSrc"].endswith("assets/ai/grok-white.png")
