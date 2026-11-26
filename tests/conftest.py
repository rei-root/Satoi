"""Общие приспособления тестов.

Код расширения — это JavaScript, а прогон орка — pytest. Мост
`tests/js/bridge.mjs` вызывает функцию ES-модуля в node и возвращает
результат; приспособление `js` даёт тестам именно это.
"""

import json
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
BRIDGE = ROOT / "tests" / "js" / "bridge.mjs"


def call_js(module, fn, args=None):
    """Вызвать функцию модуля расширения и вернуть её результат."""
    payload = {"module": module, "fn": fn, "args": list(args or [])}
    process = subprocess.run(
        ["node", str(BRIDGE)],
        input=json.dumps(payload),
        capture_output=True,
        text=True,
        cwd=str(ROOT),
        check=False,
    )
    if not process.stdout.strip():
        raise AssertionError(f"мост не ответил: {process.stderr}")
    answer = json.loads(process.stdout)
    if not answer.get("ok"):
        raise AssertionError(f"ошибка в коде расширения: {answer.get('error')}")
    return answer.get("result")


@pytest.fixture(scope="session")
def js():
    """Вызов кода расширения из теста."""
    return call_js
