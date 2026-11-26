/**
 * Строки интерфейса: язык, загрузка файлов локализации, подстановка.
 *
 * Язык панели выбирает пользователь в настройках, а не браузер, поэтому
 * `browser.i18n.getMessage` (который отдаёт язык браузера) для интерфейса не
 * годится. Файлы `_locales/<lang>/messages.json` расширение читает само.
 * `browser.i18n` остаётся только для метаданных манифеста.
 */

/** Языки, которые перевёл продукт. */
export const SUPPORTED_LOCALES = ["en", "ru"];

/** Английский — язык по умолчанию (требование R16). */
export const DEFAULT_LOCALE = "en";

/**
 * Привести произвольную строку языка к поддерживаемой.
 * Неизвестный язык — английский.
 */
export function normalizeLocale(locale) {
  const base = String(locale ?? "")
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];
  return SUPPORTED_LOCALES.includes(base) ? base : DEFAULT_LOCALE;
}

/**
 * Подставить `{{имя}}` в шаблон. Неизвестное имя остаётся как есть —
 * так видно, что в строке опечатка, а не пустое значение.
 */
export function substitute(template, params) {
  const text = String(template ?? "");
  if (!params) {
    return text;
  }
  return text.replace(/\{\{(\w+)\}\}/g, (match, name) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

/**
 * Сделать переводчик по набору сообщений.
 *
 * `lookup` — запасной источник строки (например, `browser.i18n.getMessage`),
 * если ключа нет в файле локализации. Отсутствующий совсем ключ — сам ключ:
 * он виден на экране и его можно найти.
 */
export function createTranslator(messages, lookup) {
  const table = messages && typeof messages === "object" ? messages : {};
  return function translate(key, params) {
    const entry = table[key];
    let text = entry && typeof entry.message === "string" ? entry.message : "";
    if (!text && typeof lookup === "function") {
      text = String(lookup(key) ?? "");
    }
    if (!text) {
      return String(key);
    }
    return substitute(text, params);
  };
}

/**
 * Загрузить набор сообщений языка.
 *
 * `urlFor` — функция, превращающая путь внутри расширения в URL
 * (`browser.runtime.getURL`). `fetchImpl` — загрузчик (в браузере — `fetch`).
 * Если файла языка нет, берётся английский: интерфейс должен быть на месте
 * всегда, даже если перевод не загрузился.
 *
 * `fallbackGet` — запасной источник строк, когда недоступны все файлы
 * локализации (например, `browser.i18n.getMessage`). Без него панель
 * осталась бы пустой, а с ним покажет строки языка браузера.
 */
export async function loadMessages({ fetchImpl, urlFor, locale, fallbackGet }) {
  const wanted = normalizeLocale(locale);
  const codes = wanted === DEFAULT_LOCALE ? [DEFAULT_LOCALE] : [wanted, DEFAULT_LOCALE];
  let lastError = null;
  for (const code of codes) {
    try {
      const response = await fetchImpl(urlFor(`_locales/${code}/messages.json`));
      if (!response || !response.ok) {
        throw new Error(`HTTP ${response ? response.status : "?"}`);
      }
      const data = await response.json();
      if (data && typeof data === "object") {
        return { locale: code, messages: data, fallbackGet };
      }
      throw new Error("файл локализации не разобран");
    } catch (error) {
      lastError = error;
    }
  }
  if (typeof fallbackGet === "function") {
    return { locale: wanted, messages: {}, fallbackGet };
  }
  throw lastError ?? new Error("файлы локализации недоступны");
}
