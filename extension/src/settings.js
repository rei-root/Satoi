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

/** Границы радиуса региона, пиксели. */
export const REGION_RADIUS_MIN = 50;
export const REGION_RADIUS_MAX = 2000;
export const REGION_RADIUS_DEFAULT = 400;

/** Настройки по умолчанию. */
export const DEFAULT_SETTINGS = {
  sendPage: false,
  sendImages: false,
  webSearch: false,
  autofill: false,
  regionRadius: REGION_RADIUS_DEFAULT,
  locale: "en",
  theme: "auto",
  searchEndpoint: "",
  searchKey: "",
};

/**
 * Нормализовать настройки: неизвестное значение заменяется умолчанием,
 * радиус зажимается в допустимые границы.
 */
export function normalizeSettings(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const radius = Number(source.regionRadius);
  const safeRadius = Number.isFinite(radius)
    ? Math.min(REGION_RADIUS_MAX, Math.max(REGION_RADIUS_MIN, Math.round(radius)))
    : REGION_RADIUS_DEFAULT;
  return {
    sendPage: Boolean(source.sendPage),
    sendImages: Boolean(source.sendImages),
    webSearch: Boolean(source.webSearch),
    autofill: Boolean(source.autofill),
    regionRadius: safeRadius,
    locale: normalizeLocale(source.locale),
    theme: normalizeTheme(source.theme),
    // Пустой адрес — сервис поиска по умолчанию, ключ при этом не нужен.
    searchEndpoint: String(source.searchEndpoint ?? "").trim(),
    searchKey: String(source.searchKey ?? "").trim(),
  };
}
