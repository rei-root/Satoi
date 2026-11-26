/** Настройки, тема и локализация: умолчания, границы, подстановка. */

import {
  createTranslator,
  loadMessages,
  normalizeLocale,
  substitute,
} from "../../../extension/src/locale.js";
import { normalizeSettings, REGION_RADIUS_MAX, REGION_RADIUS_MIN } from "../../../extension/src/settings.js";
import { normalizeTheme, resolveTheme } from "../../../extension/src/theme.js";

export async function run() {
  return {
    localeFallback: await localeFallback(),
    defaults: normalizeSettings({}),
    radiusTooSmall: normalizeSettings({ regionRadius: 5 }).regionRadius,
    radiusTooBig: normalizeSettings({ regionRadius: 99999 }).regionRadius,
    radiusNotNumber: normalizeSettings({ regionRadius: "много" }).regionRadius,
    radiusBounds: { min: REGION_RADIUS_MIN, max: REGION_RADIUS_MAX },
    themes: {
      autoDark: resolveTheme("auto", true),
      autoLight: resolveTheme("auto", false),
      forcedDark: resolveTheme("dark", false),
      forcedLight: resolveTheme("light", true),
      unknown: resolveTheme("rainbow", true),
      normalized: normalizeTheme("rainbow"),
    },
    locales: {
      ru: normalizeLocale("ru-RU"),
      en: normalizeLocale("en"),
      unknown: normalizeLocale("fr"),
      empty: normalizeLocale(""),
    },
    substitute: substitute("Region {{x}} of {{y}}", { x: 10, y: 20 }),
    substituteUnknown: substitute("Region {{x}} of {{y}}", { x: 10 }),
    translate: createTranslator({ a: { message: "Hello {{name}}" } })("a", { name: "Bob" }),
    translateMissing: createTranslator({})("missing"),
  };
}

/**
 * Если файлы локализации недоступны, панель не должна остаться пустой:
 * строки берутся из запасного источника.
 */
async function localeFallback() {
  const failingFetch = async () => {
    throw new Error("файлы недоступны");
  };
  const loaded = await loadMessages({
    fetchImpl: failingFetch,
    urlFor: (path) => path,
    locale: "ru",
    fallbackGet: (key) => `fallback:${key}`,
  });
  const translate = createTranslator(loaded.messages, loaded.fallbackGet);
  return { locale: loaded.locale, text: translate("appTitle") };
}
