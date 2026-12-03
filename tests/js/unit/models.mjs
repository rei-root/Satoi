/** Модели: проверка формы привязки, семейство, маскирование ключа. */

import { MODEL_LOGOS, MODEL_LOGOS_DARK } from "../../../extension/src/logos.js";
import {
  detectFamily,
  maskKey,
  normalizeBinding,
  validateBinding,
} from "../../../extension/src/models.js";

const GOOD = {
  name: "Claude",
  provider: "anthropic",
  baseUrl: "https://api.anthropic.com",
  modelId: "claude-sonnet-4-5",
  apiKey: "sk-ant-api03-0123456789",
};

export function run() {
  return {
    valid: validateBinding(GOOD),
    empty: validateBinding({}),
    badUrl: validateBinding({ ...GOOD, baseUrl: "не адрес" }),
    badScheme: validateBinding({ ...GOOD, baseUrl: "ftp://example.com" }),
    families: {
      claude: detectFamily("claude-sonnet-4-5"),
      gpt: detectFamily("gpt-4o"),
      gemini: detectFamily("gemini-2.0-flash"),
      meta: detectFamily("meta-llama/Llama-3.3-70b"),
      mistral: detectFamily("mistral-large-latest"),
      deepseek: detectFamily("deepseek-chat"),
      qwen: detectFamily("qwen3-max"),
      grok: detectFamily("grok-4"),
      kimi: detectFamily("moonshotai/kimi-k2"),
      minimax: detectFamily("MiniMax-M3"),
      gigachat: detectFamily("GigaChat-Pro"),
      glm: detectFamily("glm-4.6"),
      generic: detectFamily("my-local-model"),
    },
    logoFiles: Object.fromEntries(
      Object.keys(MODEL_LOGOS)
        .sort()
        .map((family) => [family, MODEL_LOGOS[family]]),
    ),
    logoFilesDark: Object.fromEntries(
      Object.keys(MODEL_LOGOS_DARK)
        .sort()
        .map((family) => [family, MODEL_LOGOS_DARK[family]]),
    ),
    mask: maskKey(GOOD.apiKey),
    maskShort: maskKey("short"),
    maskEmpty: maskKey(""),
    normalized: normalizeBinding({ ...GOOD, baseUrl: "https://api.anthropic.com/" }),
    normalizedUnknownProvider: normalizeBinding({ ...GOOD, provider: "nonsense" }),
  };
}
