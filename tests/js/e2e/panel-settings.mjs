/**
 * Настройки: отдельный экран, переключатели, язык, тема.
 */

import { createPanelEnv, waitFor } from "../helpers.mjs";

export async function run() {
  const env = await createPanelEnv();
  const { document } = env;

  const closed = {
    chatHidden: document.getElementById("view-chat").hidden,
    settingsHidden: document.getElementById("view-settings").hidden,
  };

  document.getElementById("settings-button").click();
  const opened = {
    chatHidden: document.getElementById("view-chat").hidden,
    settingsHidden: document.getElementById("view-settings").hidden,
    title: document.getElementById("settings-title").textContent,
  };

  const pageToggle = document.getElementById("setting-send-page");
  pageToggle.checked = true;
  pageToggle.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(() => env.storage.get("settings")?.sendPage === true, {
    label: "сохранение настройки",
  });

  const imagesToggle = document.getElementById("setting-send-images");
  imagesToggle.checked = true;
  imagesToggle.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(() => env.storage.get("settings")?.sendImages === true, {
    label: "сохранение опции изображений",
  });

  const quickToggle = document.getElementById("quick-web-search");
  quickToggle.checked = true;
  quickToggle.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(() => env.storage.get("settings")?.webSearch === true, {
    label: "сохранение поиска",
  });

  const theme = document.getElementById("setting-theme");
  theme.value = "dark";
  theme.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(() => document.documentElement.getAttribute("data-theme") === "dark", {
    label: "тёмная тема",
  });

  const searchEndpoint = document.getElementById("setting-search-endpoint");
  searchEndpoint.value = "https://search.example/find";
  searchEndpoint.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(
    () => env.storage.get("settings")?.searchEndpoint === "https://search.example/find",
    { label: "адрес сервиса поиска" },
  );

  const searchKey = document.getElementById("setting-search-key");
  searchKey.value = "search-secret";
  searchKey.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(() => env.storage.get("settings")?.searchKey === "search-secret", {
    label: "ключ сервиса поиска",
  });

  const language = document.getElementById("setting-language");
  language.value = "ru";
  language.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(
    () => document.getElementById("settings-title").textContent === "Настройки",
    { label: "русский язык" },
  );

  const russian = {
    settingsTitle: document.getElementById("settings-title").textContent,
    sendPageLabel: document.getElementById("setting-send-page-label").textContent,
    language: document.documentElement.lang,
    themeAttribute: document.documentElement.getAttribute("data-theme"),
    themeMode: document.documentElement.getAttribute("data-theme-mode"),
  };

  const languageBack = document.getElementById("setting-language");
  languageBack.value = "en";
  languageBack.dispatchEvent(new env.window.Event("change", { bubbles: true }));
  await waitFor(
    () => document.getElementById("settings-title").textContent === "Settings",
    { label: "английский язык" },
  );

  return {
    closed,
    opened,
    russian,
    englishTitle: document.getElementById("settings-title").textContent,
    storedSettings: env.storage.get("settings"),
  };
}
