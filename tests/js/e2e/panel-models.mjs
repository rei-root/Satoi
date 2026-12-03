/**
 * Модели в панели: пусто по умолчанию, привязка, меню, логотип.
 */

import { bindModel, createPanelEnv, flush } from "../helpers.mjs";

export async function run() {
  const env = await createPanelEnv();
  const { document } = env;

  const empty = {
    options: document.querySelectorAll("#model-menu .model-option").length,
    name: document.getElementById("model-select-name").textContent,
    notice: document.querySelector("#messages .notice-title")?.textContent ?? "",
    apiCalls: env.calls.filter((call) => !call.url.startsWith("moz-extension://"))
      .length,
  };

  await bindModel(document, {
    name: "Claude",
    provider: "anthropic",
    baseUrl: "https://api.anthropic.com",
    modelId: "claude-sonnet-4-5",
    apiKey: "sk-ant-api03-0123456789",
  });

  // Пункт «добавить модель» внутри меню тоже открывает форму.
  document.getElementById("model-select").click();
  const addItem = document.getElementById("model-menu-add");
  addItem.click();
  await flush();
  const addFromMenu = {
    formVisible: document.getElementById("view-model-form").hidden === false,
    menuClosed: document.getElementById("model-menu").hidden,
  };
  document.getElementById("model-form-cancel").click();
  await flush();

  const bound = {
    name: document.getElementById("model-select-name").textContent,
    hasLogo: Boolean(document.querySelector("#model-select-logo .model-logo")),
    options: document.querySelectorAll("#model-menu .model-option").length,
    formHidden: document.getElementById("view-model-form").hidden,
    stored: env.storage.get("models")?.length ?? 0,
    active: env.storage.get("activeModelId") ?? "",
    optionTitle: document
      .querySelector("#model-menu .model-option")
      ?.getAttribute("title") ?? "",
  };

  document.getElementById("add-model-button").click();
  document.getElementById("model-form-save").click();
  await flush();
  const invalid = {
    error: document.getElementById("model-form-error").textContent,
    stored: env.storage.get("models")?.length ?? 0,
  };

  document.getElementById("model-form-cancel").click();
  await flush();

  // Модель можно убрать из списка.
  document.getElementById("remove-model-button").click();
  await flush();
  const removed = {
    options: document.querySelectorAll("#model-menu .model-option").length,
    name: document.getElementById("model-select-name").textContent,
    stored: env.storage.get("models")?.length ?? 0,
    removeHidden: document.getElementById("remove-model-button").hidden,
  };

  return {
    empty,
    bound,
    invalid,
    removed,
    addFromMenu,
    menuVisible: !document.getElementById("model-menu").hidden,
  };
}
