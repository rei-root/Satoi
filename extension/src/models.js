/**
 * Привязка моделей: проверка формы, нормализация, маскирование ключа.
 *
 * Моделей у расширения нет: пользователь сам задаёт протокол, base URL,
 * идентификатор и ключ. Всё, что пойдёт в сеть, берётся отсюда.
 */

/** Поддерживаемые протоколы API. */
export const PROVIDERS = ["openai", "anthropic"];

/** Правила определения семейства модели по её идентификатору. */
const FAMILY_RULES = [
  ["claude", /claude/i],
  ["gemini", /gemini/i],
  ["deepseek", /deepseek/i],
  ["mistral", /mistral|mixtral|codestral|ministral/i],
  ["meta", /llama|\bmeta\b|meta-?ai/i],
  ["qwen", /qwen/i],
  ["grok", /grok/i],
  ["gpt", /\bgpt-|\bo1\b|\bo3\b|\bo4\b/i],
  ["kimi", /kimi|moonshot/i],
  ["minimax", /minimax/i],
  ["gigachat", /gigachat/i],
  ["glm", /\bglm|z\.ai|zhipu/i],
];

/**
 * Семейство модели по идентификатору.
 * Неизвестное семейство — `generic`: в списке будет общий знак.
 */
export function detectFamily(modelId) {
  const text = String(modelId ?? "");
  for (const [family, pattern] of FAMILY_RULES) {
    if (pattern.test(text)) {
      return family;
    }
  }
  return "generic";
}

/** Показать ключ, не показывая его: первые и последние четыре символа. */
export function maskKey(key) {
  const text = String(key ?? "").trim();
  if (!text) {
    return "";
  }
  if (text.length <= 8) {
    return "*".repeat(text.length);
  }
  return `${text.slice(0, 4)}…${text.slice(-4)}`;
}

/** Адрес базы — http(s)-адрес. */
export function isValidBaseUrl(value) {
  const text = String(value ?? "").trim();
  if (!text) {
    return false;
  }
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Проверить форму привязки.
 * Возвращает `{ok, errors}`: `errors` — по именам полей, готовые ключи
 * сообщений для подсветки.
 */
export function validateBinding(draft) {
  const errors = {};
  if (!String(draft?.name ?? "").trim()) {
    errors.name = "errName";
  }
  if (!String(draft?.baseUrl ?? "").trim()) {
    errors.baseUrl = "errBaseUrl";
  } else if (!isValidBaseUrl(draft.baseUrl)) {
    errors.baseUrl = "errBaseUrl";
  }
  if (!String(draft?.modelId ?? "").trim()) {
    errors.modelId = "errModelId";
  }
  if (!String(draft?.apiKey ?? "").trim()) {
    errors.apiKey = "errApiKey";
  }
  if (draft?.provider && !PROVIDERS.includes(draft.provider)) {
    errors.provider = "errProvider";
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Привести привязку к единому виду и дополнить семейством модели.
 * Хвостовые слэши у base URL убираются: адрес склеивается с путём метода.
 */
export function normalizeBinding(draft, { idFactory = defaultIdFactory } = {}) {
  const modelId = String(draft?.modelId ?? "").trim();
  return {
    id: String(draft?.id ?? "").trim() || idFactory(),
    name: String(draft?.name ?? "").trim(),
    provider: PROVIDERS.includes(draft?.provider) ? draft.provider : "openai",
    baseUrl: String(draft?.baseUrl ?? "").trim().replace(/\/+$/, ""),
    modelId,
    apiKey: String(draft?.apiKey ?? "").trim(),
    family: detectFamily(modelId),
  };
}

/** Идентификатор привязки. */
function defaultIdFactory() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `model-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
