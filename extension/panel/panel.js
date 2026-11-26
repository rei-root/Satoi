/**
 * Точка входа панели.
 *
 * Тонкая обёртка: настоящие API браузера и настоящее хранилище. Вся логика —
 * в `../src/panel.js`, чтобы её можно было проверять тестами с подменёнными
 * API браузера.
 */

import { createPanel } from "../src/panel.js";
import { createStore } from "../src/store.js";

const panel = createPanel({
  document,
  window,
  browser,
  fetchImpl: window.fetch.bind(window),
  store: createStore(browser),
});

panel.init();
