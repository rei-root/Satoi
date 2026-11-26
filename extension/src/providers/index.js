/**
 * Выбор адаптера протокола.
 *
 * Протокол задаёт пользователь при привязке модели; всё, что ниже, работает
 * с адаптером и не знает, кто перед ним.
 */

import * as anthropic from "./anthropic.js";
import * as openai from "./openai.js";

const ADAPTERS = {
  openai,
  anthropic,
};

/** Адаптер по протоколу. Неизвестный протокол — OpenAI-совместимый. */
export function getAdapter(provider) {
  return Object.hasOwn(ADAPTERS, provider) ? ADAPTERS[provider] : ADAPTERS.openai;
}

/** Умеет ли протокол искать в интернете сам, без помощи расширения. */
export function supportsNativeWebSearch(provider) {
  return provider === anthropic.PROVIDER;
}

/**
 * Инструменты поиска для протокола.
 * У Anthropic — встроенный в API, у остальных — клиентская функция,
 * вызов которой расширение обрабатывает само.
 */
export function buildWebSearchTools(provider, { enabled }) {
  if (!enabled) {
    return [];
  }
  const adapter = getAdapter(provider);
  return [adapter.WEB_SEARCH_TOOL];
}
