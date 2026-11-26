/**
 * Тема панели: по умолчанию следует за браузером, вручную — светлая или тёмная.
 *
 * «Как в браузере» — это не запрос к API, а подписка на
 * `prefers-color-scheme` в CSS. Панель сообщает выбранный режим атрибутом
 * `data-theme-mode` на корне, а CSS сам решает, какая палитра показывать.
 */

/** Режимы темы, доступные в настройках. */
export const THEMES = ["auto", "light", "dark"];

/** Привести произвольное значение к поддерживаемому режиму. */
export function normalizeTheme(theme) {
  return THEMES.includes(theme) ? theme : "auto";
}

/**
 * Итоговая тема оформления.
 * `prefersDark` — что сейчас выбрано в браузере (для режима `auto`).
 */
export function resolveTheme(theme, prefersDark) {
  const mode = normalizeTheme(theme);
  if (mode === "auto") {
    return prefersDark ? "dark" : "light";
  }
  return mode;
}

/**
 * Применить тему к документу и вернуть итоговую.
 * `data-theme` — палитра, `data-theme-mode` — выбранный пользователем режим
 * (нужен CSS, чтобы в режиме `auto` палитра следовала за браузером).
 */
export function applyTheme(document, theme, prefersDark) {
  const resolved = resolveTheme(theme, prefersDark);
  const root = document?.documentElement;
  if (root) {
    root.setAttribute("data-theme", resolved);
    root.setAttribute("data-theme-mode", normalizeTheme(theme));
  }
  return resolved;
}
