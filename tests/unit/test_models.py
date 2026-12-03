"""Привязка моделей: проверка формы, семейство, маскирование ключа."""

MODULE = "tests/js/unit/models.mjs"

GOOD = {
    "name": "Claude",
    "provider": "anthropic",
    "baseUrl": "https://api.anthropic.com",
    "modelId": "claude-sonnet-4-5",
    "apiKey": "sk-ant-api03-0123456789",
}


def test_binding_requires_all_fields(js):
    report = js(MODULE, "run")
    assert report["valid"]["ok"] is True
    assert report["valid"]["errors"] == {}
    assert set(report["empty"]["errors"]) == {
        "name",
        "baseUrl",
        "modelId",
        "apiKey",
    }
    assert report["empty"]["ok"] is False


def test_binding_rejects_wrong_base_url(js):
    report = js(MODULE, "run")
    assert report["badUrl"]["ok"] is False
    assert "baseUrl" in report["badUrl"]["errors"]
    assert report["badScheme"]["ok"] is False


def test_model_family_detected_by_identifier(js):
    report = js(MODULE, "run")
    families = report["families"]
    assert families["claude"] == "claude"
    assert families["gpt"] == "gpt"
    assert families["gemini"] == "gemini"
    assert families["meta"] == "meta"
    assert families["mistral"] == "mistral"
    assert families["deepseek"] == "deepseek"
    assert families["generic"] == "generic"


def test_every_family_of_the_owner_has_its_own_logo(js):
    report = js(MODULE, "run")
    families = report["families"]
    logos = report["logoFiles"]
    assert set(logos) == {
        "claude",
        "deepseek",
        "gemini",
        "gigachat",
        "glm",
        "gpt",
        "grok",
        "kimi",
        "meta",
        "minimax",
        "mistral",
        "qwen",
    }
    for family, path in logos.items():
        assert family in families, family
        assert path.startswith("assets/ai/"), family
        assert path.endswith(".png"), family
    assert logos["gpt"] == "assets/ai/chatgpt.png"
    assert logos["claude"] == "assets/ai/claude.png"
    assert logos["meta"] == "assets/ai/meta.png"


def test_monochrome_families_have_a_light_variant_for_the_dark_theme(js):
    report = js(MODULE, "run")
    assert report["logoFilesDark"] == {
        "gpt": "assets/ai/chatgpt-white.png",
        "grok": "assets/ai/grok-white.png",
    }


def test_new_families_are_detected_by_identifier(js):
    report = js(MODULE, "run")
    families = report["families"]
    assert families["qwen"] == "qwen"
    assert families["grok"] == "grok"
    assert families["kimi"] == "kimi"
    assert families["minimax"] == "minimax"
    assert families["gigachat"] == "gigachat"
    assert families["glm"] == "glm"


def test_api_key_is_masked_for_display(js):
    report = js(MODULE, "run")
    assert "sk-ant-api03-0123456789" not in report["mask"]
    assert report["mask"].startswith("sk-a")
    assert report["mask"].endswith("6789")
    assert report["maskShort"] == "*****"
    assert report["maskEmpty"] == ""


def test_binding_normalized(js):
    report = js(MODULE, "run")
    normalized = report["normalized"]
    assert normalized["baseUrl"] == "https://api.anthropic.com"
    assert normalized["family"] == "claude"
    assert normalized["id"]
    assert report["normalizedUnknownProvider"]["provider"] == "openai"
