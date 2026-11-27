/**
 * Настройки панели: значения по умолчанию и нормализация.
 *
 * Значения по умолчанию — продуктовое решение, а не техническое:
 * страница не передаётся, изображения не передаются, поиск в интернете
 * выключен, автозаполнение выключено. Всё, что уводит данные с машины
 * пользователя, включается руками.
 */

import { normalizeLocale } from "./locale.js";
import { normalizeTheme } from "./theme.js";

/** Настройки по умолчанию. */
export const DEFAULT_SETTINGS = {
  sendPage: false,
  sendImages: false,
  webSearch: false,
  autofill: false,
  locale: "en",
  theme: "auto",
  searchEndpoint: "",
  searchKey: "",
};

/**
 * Нормализовать настройки: неизвестное значение заменяется умолчанием.
 */
export function normalizeSettings(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  return {
    sendPage: Boolean(source.sendPage),
    sendImages: Boolean(source.sendImages),
    webSearch: Boolean(source.webSearch),
    autofill: Boolean(source.autofill),
    locale: normalizeLocale(source.locale),
    theme: normalizeTheme(source.theme),
    // Пустой адрес — сервис поиска по умолчанию, ключ при этом не нужен.
    searchEndpoint: String(source.searchEndpoint ?? "").trim(),
    searchKey: String(source.searchKey ?? "").trim(),
  };
}
