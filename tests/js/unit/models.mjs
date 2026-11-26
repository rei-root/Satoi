/** Модели: проверка формы привязки, семейство, маскирование ключа. */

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
      llama: detectFamily("llama-3.3-70b"),
      mistral: detectFamily("mistral-large-latest"),
      deepseek: detectFamily("deepseek-chat"),
      generic: detectFamily("my-local-model"),
    },
    mask: maskKey(GOOD.apiKey),
    maskShort: maskKey("short"),
    maskEmpty: maskKey(""),
    normalized: normalizeBinding({ ...GOOD, baseUrl: "https://api.anthropic.com/" }),
    normalizedUnknownProvider: normalizeBinding({ ...GOOD, provider: "nonsense" }),
  };
}
