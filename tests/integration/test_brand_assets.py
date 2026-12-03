"""Графика расширения: файлы владельца, их размер и происхождение.

Иконки интерфейса копируются в расширение без изменений — поэтому хеш
обязан совпадать с присланным. Логотипы моделей ужимаются до размера
панели, поэтому у них проверяются размеры, а не хеш.
"""

import hashlib
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTENSION = ROOT / "extension"

# Иконки, которые владелец прислал 2026-12-03: копии в расширении должны
# совпадать с ними байт в байт.
OWNER_ICONS = {
    "icons/add.png": "72f624e9395851637a3dfaff2bb7e8f57201b68c53389602375c8c9c41430d73",
    "icons/arrow-down.png": "a5eeddf29e69105a2dfb7edcb6cea2785747003192bc2c7ee0d4fecdcf3aa470",
    "icons/arrow-left.png": "59aabea7e6219dee84b6b2198b0bf05a207109f72825093cf788a4f65f3ce0a8",
    "icons/arrow-right.png": "9d90890e9c8bb1b305a3027ec27a7d0eab992c515134d3a1b7b2e19b0507171b",
    "icons/arrow-up.png": "113da52735a002161c5c2487792493a44198bdad2237e5724eef9fa3de2378a5",
    "icons/cancel.png": "f95fb257905db6e5b8179ffb3f85a2a8e1eb70820803fa144a220ab92346d6e0",
    "icons/refresh.png": "211b67ed11f848355f2ff0b1ac82e51f94663c46dd80cf3def4f367241290b5c",
    "icons/settings.png": "2e40a0825f7cccdfdbe363cf734ad67b85a0f4edec43789ba361f5f0f978dce4",
    "icons/stop.png": "b5cea666fd6b4135f486fc70a94730761b88068e2113c9a0ac8e8b6e29198c3b",
    "icons/trash.png": "cceb4f8196d14bd66efab094ea9cf8eb8cd2aa4382a1731d2ec73495875e9653",
    "icons/satoi.svg": "77d69ed6dddb3c9453e02e026218c3f43a1405f2254c5f6485461e17fa0babd0",
}

# Логотипы семейств моделей: владелец прислал двенадцать файлов.
MODEL_LOGOS = (
    "chatgpt",
    "claude",
    "deepseek",
    "gemini",
    "gigachat",
    "glm",
    "grok",
    "kimi",
    "meta",
    "minimax",
    "mistral",
    "qwen",
)

# Светлые варианты одноцветных знаков — для тёмной темы.
WHITE_LOGOS = (
    "chatgpt-white",
    "grok-white",
)


def sha256(path: Path) -> str:
    """Хеш файла."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def png_size(path: Path) -> tuple[int, int]:
    """Размер PNG по его заголовку."""
    with path.open("rb") as handle:
        header = handle.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n", path
    width, height = struct.unpack(">II", header[16:24])
    return width, height


def test_interface_icons_are_the_files_the_owner_sent():
    for name, digest in OWNER_ICONS.items():
        path = EXTENSION / name
        assert path.exists(), name
        assert sha256(path) == digest, name


def test_extension_logo_is_the_new_satoi_logo():
    svg = EXTENSION / "icons" / "satoi.svg"
    assert svg.exists()
    assert "viewBox" in svg.read_text(encoding="utf-8")
    assert png_size(EXTENSION / "icons" / "satoi.png")[0] == 128


def test_model_logos_are_prepared_for_a_small_slot():
    for name in MODEL_LOGOS + WHITE_LOGOS:
        path = EXTENSION / "assets" / "ai" / f"{name}.png"
        assert path.exists(), name
        width, height = png_size(path)
        assert max(width, height) <= 64, name
        assert path.stat().st_size <= 24 * 1024, name


def test_brand_assets_do_not_bloat_the_package():
    total = sum(
        path.stat().st_size
        for path in list((EXTENSION / "assets" / "ai").glob("*.png"))
        + list((EXTENSION / "icons").glob("*.png"))
    )
    assert total <= 256 * 1024


def test_model_logos_are_not_tinted_by_the_panel():
    css = (EXTENSION / "panel" / "panel.css").read_text(encoding="utf-8")
    for rule in css.split("}"):
        if "model-logo" in rule and "filter" in rule:
            raise AssertionError(f"логотип модели перекрашивается: {rule}")
