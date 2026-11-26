/**
 * Панель: переписка с моделью, меню моделей, экран настроек.
 *
 * Логика панели живёт здесь, а не в `panel/panel.js`: так её можно собрать
 * в тесте с настоящим DOM (jsdom) и настоящими подменёнными API браузера.
 * `panel/panel.js` — тонкая точка входа, которая подставляет настоящие API.
 */

import { planActions } from "./autofill.js";
import { parseActions, runConversation } from "./chat.js";
import { buildContextPayload, loadImageDataUris } from "./context.js";
import { createTranslator, loadMessages, normalizeLocale } from "./locale.js";
import { createLogo } from "./logos.js";
import { maskKey, normalizeBinding, validateBinding } from "./models.js";
import {
  applyFieldActions,
  clearRegion,
  collectFields,
  collectPageContext,
  readRegion,
  startRegionPicker,
} from "./page.js";
import { DEFAULT_SETTINGS, normalizeSettings } from "./settings.js";
import { applyTheme } from "./theme.js";

/** Идентификатор нового диалога. */
function newId(prefix) {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Собрать панель.
 * `document`, `window`, `browser` и `fetchImpl` передаются снаружи: в браузере
 * это настоящие объекты страницы расширения, в тесте — DOM из jsdom и
 * подменённые API браузера.
 */
export function createPanel({ document, window, browser, fetchImpl, store }) {
  const state = {
    settings: normalizeSettings(DEFAULT_SETTINGS),
    models: [],
    activeModelId: "",
    conversations: [],
    activeConversationId: "",
    region: null,
    t: (key) => key,
    locale: "en",
    busy: false,
  };

  const el = (id) => document.getElementById(id);

  /** Текущий диалог; при отсутствии — новый пустой. */
  function currentConversation() {
    let conversation = state.conversations.find(
      (item) => item.id === state.activeConversationId,
    );
    if (!conversation) {
      conversation = { id: newId("chat"), title: "", messages: [] };
      state.conversations.unshift(conversation);
      state.activeConversationId = conversation.id;
    }
    return conversation;
  }

  /** Активная модель или `null`. */
  function activeModel() {
    return state.models.find((model) => model.id === state.activeModelId) ?? null;
  }

  // === отрисовка ============================================================

  function applyLocale() {
    const t = state.t;
    document.title = t("appTitle");
    el("app-title").textContent = t("appTitle");
    el("settings-button").title = t("settingsButton");
    el("settings-button").setAttribute("aria-label", t("settingsButton"));
    el("close-button").title = t("closePanelButton");
    el("close-button").setAttribute("aria-label", t("closePanelButton"));
    el("model-label").textContent = t("modelLabel");
    el("add-model-button").textContent = t("addModelButton");
    el("remove-model-button").title = t("removeModelButton");
    el("remove-model-button").setAttribute("aria-label", t("removeModelButton"));
    el("composer-input").placeholder = t("composerPlaceholder");
    el("send-button").textContent = t("sendButton");
    el("new-chat-button").textContent = t("newChatButton");
    el("save-chat-button").textContent = t("saveChatButton");
    el("select-region-button").textContent = t("selectRegionButton");
    el("clear-region-button").textContent = t("clearRegionButton");
    el("summarize-button").textContent = t("summarizeButton");
    el("quick-images-label").textContent = t("sendImagesLabel");
    el("quick-web-search-label").textContent = t("webSearchLabel");
    el("settings-title").textContent = t("settingsTitle");
    el("settings-back-button").setAttribute("aria-label", t("cancelButton"));
    el("setting-send-page-label").textContent = t("sendPageLabel");
    el("setting-send-page-hint").textContent = t("sendPageHint");
    el("setting-send-images-label").textContent = t("sendImagesLabel");
    el("setting-send-images-hint").textContent = t("sendImagesHint");
    el("setting-web-search-label").textContent = t("webSearchLabel");
    el("setting-web-search-hint").textContent = t("webSearchHint");
    el("setting-autofill-label").textContent = t("autofillLabel");
    el("setting-autofill-hint").textContent = t("autofillHint");
    el("setting-region-radius-label").textContent = t("regionRadiusLabel");
    el("setting-language-label").textContent = t("languageLabel");
    el("setting-theme-label").textContent = t("themeLabel");
    el("setting-search-endpoint-label").textContent = t("searchEndpointLabel");
    el("setting-search-endpoint-hint").textContent = t("searchEndpointHint");
    el("setting-search-key-label").textContent = t("searchKeyLabel");
    el("model-form-title").textContent = t("modelFormTitle");
    el("field-name-label").textContent = t("fieldName");
    el("field-provider-label").textContent = t("fieldProvider");
    el("field-base-url-label").textContent = t("fieldBaseUrl");
    el("field-model-id-label").textContent = t("fieldModelId");
    el("field-api-key-label").textContent = t("fieldApiKey");
    el("model-form-cancel").textContent = t("cancelButton");
    el("model-form-save").textContent = t("saveButton");
    const provider = el("field-provider");
    provider.options[0].textContent = t("providerOpenAi");
    provider.options[1].textContent = t("providerAnthropic");
    const language = el("setting-language");
    language.options[0].textContent = t("languageEnglish");
    language.options[1].textContent = t("languageRussian");
    const theme = el("setting-theme");
    theme.options[0].textContent = t("themeAuto");
    theme.options[1].textContent = t("themeLight");
    theme.options[2].textContent = t("themeDark");
  }

  function renderModels() {
    const model = activeModel();
    const logo = el("model-select-logo");
    const name = el("model-select-name");
    logo.replaceChildren(...(model ? [createLogo(document, model.family)] : []));
    name.textContent = model ? model.name : state.t("modelPlaceholder");
    el("remove-model-button").hidden = !model;

    const menu = el("model-menu");
    menu.textContent = "";
    for (const item of state.models) {
      const option = document.createElement("li");
      option.className = "model-option";
      option.setAttribute("role", "option");
      option.setAttribute(
        "aria-selected",
        item.id === state.activeModelId ? "true" : "false",
      );
      option.dataset.modelId = item.id;
      option.title = `${item.name} · ${maskKey(item.apiKey)}`;
      const logoBox = document.createElement("span");
      logoBox.className = "model-option-logo";
      logoBox.replaceChildren(createLogo(document, item.family));
      const label = document.createElement("span");
      label.className = "model-option-name";
      label.textContent = item.name;
      option.append(logoBox, label);
      menu.appendChild(option);
    }
    const add = document.createElement("li");
    add.className = "model-menu-add";
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "text-button";
    addButton.id = "model-menu-add";
    addButton.textContent = state.t("addModelButton");
    add.appendChild(addButton);
    menu.appendChild(add);
  }

  function messageNode(message) {
    const node = document.createElement("div");
    node.className =
      message.role === "user" ? "message message-user" : "message";
    const role = document.createElement("div");
    role.className = "message-role";
    role.textContent =
      message.role === "user" ? state.t("youLabel") : state.t("assistantLabel");
    const body = document.createElement("div");
    body.className = "message-body";
    body.textContent = message.text ?? "";
    node.append(role, body);
    return node;
  }

  function noticeNode(title, text) {
    const node = document.createElement("div");
    node.className = "notice";
    const head = document.createElement("div");
    head.className = "notice-title";
    head.textContent = title;
    const body = document.createElement("div");
    body.textContent = text;
    node.append(head, body);
    return node;
  }

  function renderMessages() {
    const box = el("messages");
    box.textContent = "";
    const conversation = currentConversation();
    if (!conversation.messages.length) {
      box.appendChild(noticeNode(state.t("welcomeTitle"), state.t("welcomeBody")));
      return;
    }
    for (const message of conversation.messages) {
      box.appendChild(messageNode(message));
    }
    box.scrollTop = box.scrollHeight;
  }

  function renderSettings() {
    el("setting-send-page").checked = state.settings.sendPage;
    el("setting-send-images").checked = state.settings.sendImages;
    el("setting-web-search").checked = state.settings.webSearch;
    el("setting-autofill").checked = state.settings.autofill;
    el("setting-region-radius").value = String(state.settings.regionRadius);
    el("setting-language").value = state.settings.locale;
    el("setting-theme").value = state.settings.theme;
    el("setting-search-endpoint").value = state.settings.searchEndpoint;
    el("setting-search-key").value = state.settings.searchKey;
    el("quick-images").checked = state.settings.sendImages;
    el("quick-web-search").checked = state.settings.webSearch;
  }

  function renderRegion() {
    const status = el("region-status");
    if (state.region) {
      status.textContent = state.t("regionSelected", {
        x: Math.round(state.region.x),
        y: Math.round(state.region.y),
        radius: state.region.radius,
      });
    } else {
      status.textContent = "";
    }
  }

  function render() {
    applyLocale();
    renderModels();
    renderMessages();
    renderSettings();
    renderRegion();
  }

  /** Показать один из экранов. */
  function showView(name) {
    el("view-chat").hidden = name !== "chat";
    el("view-settings").hidden = name !== "settings";
    el("view-model-form").hidden = name !== "model-form";
  }

  // === работа со страницей ==================================================

  async function activeTab() {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    return tabs?.[0] ?? null;
  }

  /** Выполнить функцию в текущей вкладке и вернуть её результат. */
  async function runOnPage(func, args = []) {
    const tab = await activeTab();
    if (!tab?.id) {
      return null;
    }
    try {
      const results = await browser.scripting.executeScript({
        target: { tabId: tab.id },
        func,
        args,
      });
      return results?.[0]?.result ?? null;
    } catch {
      return null;
    }
  }

  // === действия =============================================================

  /** Отправить вопрос активной модели. */
  async function send() {
    if (state.busy) {
      return;
    }
    const prompt = el("composer-input").value.trim();
    if (!prompt) {
      return;
    }
    const model = activeModel();
    if (!model) {
      const conversation = currentConversation();
      conversation.messages.push({
        role: "assistant",
        notice: true,
        text: `${state.t("noModelTitle")}\n${state.t("noModelBody")}`,
      });
      renderMessages();
      return;
    }
    state.busy = true;
    el("send-button").disabled = true;

    const conversation = currentConversation();
    conversation.messages.push({ role: "user", text: prompt });
    el("composer-input").value = "";
    renderMessages();

    let pageContext = { title: "", url: "", text: "", images: [] };
    if (state.settings.sendPage) {
      pageContext = (await runOnPage(collectPageContext)) ?? pageContext;
    }
    const images = state.settings.sendImages
      ? await loadImageDataUris(pageContext.images, fetchImpl)
      : [];
    const payload = buildContextPayload({
      pageContext,
      sendPage: state.settings.sendPage,
      sendImages: state.settings.sendImages,
      images,
    });

    const answer = { role: "assistant", text: "" };
    conversation.messages.push(answer);
    renderMessages();

    try {
      await runConversation({
        model,
        history: conversation.messages.slice(0, -2).filter((message) => !message.notice),
        prompt,
        pageText: payload.text,
        images: payload.images,
        includeImages: state.settings.sendImages,
        webSearch: state.settings.webSearch,
        autofill: state.settings.autofill,
        fetchImpl,
        search: {
          backend: state.settings.searchEndpoint ? "custom" : "duckduckgo",
          endpoint: state.settings.searchEndpoint,
          apiKey: state.settings.searchKey,
        },
        onDelta: (chunk) => {
          answer.text += chunk;
          const nodes = el("messages").querySelectorAll(".message-body");
          const last = nodes[nodes.length - 1];
          if (last) {
            last.textContent = answer.text;
          }
        },
      });
    } catch (error) {
      answer.text = state.t("statusError", { message: error.message });
    }

    if (state.settings.autofill) {
      await applyAssistantActions(conversation);
    }

    state.busy = false;
    el("send-button").disabled = false;
    renderMessages();
    await persist();
  }

  /** Применить действия ассистента: в пределах региона и только там. */
  async function applyAssistantActions(conversation) {
    const last = [...conversation.messages]
      .reverse()
      .find((message) => message.role === "assistant");
    const actions = parseActions(last?.text ?? "");
    if (!actions.length || !state.region) {
      return;
    }
    const fields = (await runOnPage(collectFields)) ?? [];
    const plan = planActions({ actions, fields, region: state.region });
    if (!plan.apply.length) {
      return;
    }
    const result = await runOnPage(applyFieldActions, [plan.apply]);
    if (result?.rejected?.length) {
      conversation.messages.push({
        role: "assistant",
        text: state.t("regionRejected"),
      });
    }
  }

  /** Начать новый диалог. */
  async function newChat() {
    state.conversations.unshift({ id: newId("chat"), title: "", messages: [] });
    state.activeConversationId = state.conversations[0].id;
    renderMessages();
    await persist();
  }

  /** Сохранить диалог под именем, взятым из первого вопроса. */
  async function saveChat() {
    const conversation = currentConversation();
    const first = conversation.messages.find(
      (message) => message.role === "user",
    );
    conversation.title = first ? first.text.slice(0, 60) : "";
    await persist();
  }

  /** Включить выбор региона и дождаться клика по странице. */
  async function selectRegion() {
    const started = await runOnPage(startRegionPicker, [
      state.settings.regionRadius,
    ]);
    if (!started) {
      return;
    }
    for (let attempt = 0; attempt < 75; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const region = await runOnPage(readRegion);
      if (region) {
        state.region = { ...region, radius: state.settings.regionRadius };
        renderRegion();
        await persist();
        return;
      }
    }
  }

  /** Снять регион. */
  async function clearSelectedRegion() {
    await runOnPage(clearRegion);
    state.region = null;
    renderRegion();
    await persist();
  }

  // === настройки и модели ====================================================

  async function updateSettings(patch) {
    state.settings = normalizeSettings({ ...state.settings, ...patch });
    await store.saveSettings(state.settings);
    applyThemeToDocument();
    renderSettings();
  }

  async function changeLocale(locale) {
    const code = normalizeLocale(locale);
    const loaded = await loadMessages({
      fetchImpl,
      urlFor: (path) => browser.runtime.getURL(path),
      locale: code,
      fallbackGet: (key) => browser.i18n?.getMessage?.(key) ?? "",
    });
    state.locale = loaded.locale;
    state.t = createTranslator(loaded.messages, loaded.fallbackGet);
    document.documentElement.lang = state.locale;
    await updateSettings({ locale: code });
    applyLocale();
    renderModels();
    renderMessages();
  }

  function applyThemeToDocument() {
    const prefersDark =
      window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;
    applyTheme(document, state.settings.theme, prefersDark);
  }

  function openModelForm() {
    el("model-form-error").textContent = "";
    el("field-name").value = "";
    el("field-provider").value = "openai";
    el("field-base-url").value = "";
    el("field-model-id").value = "";
    el("field-api-key").value = "";
    showView("model-form");
  }

  async function saveModel() {
    const draft = {
      name: el("field-name").value,
      provider: el("field-provider").value,
      baseUrl: el("field-base-url").value,
      modelId: el("field-model-id").value,
      apiKey: el("field-api-key").value,
    };
    const { ok, errors } = validateBinding(draft);
    if (!ok) {
      const first = Object.values(errors)[0];
      el("model-form-error").textContent = state.t(first);
      return;
    }
    const model = normalizeBinding(draft);
    state.models = [...state.models, model];
    state.activeModelId = model.id;
    await store.saveModels(state.models);
    await store.saveActiveModelId(state.activeModelId);
    showView("chat");
    renderModels();
  }

  async function removeModel(id) {
    state.models = state.models.filter((model) => model.id !== id);
    if (state.activeModelId === id) {
      state.activeModelId = state.models[0]?.id ?? "";
      await store.saveActiveModelId(state.activeModelId);
    }
    await store.saveModels(state.models);
    renderModels();
  }

  // === хранение =============================================================

  async function persist() {
    await store.saveConversations(state.conversations);
    await store.saveActiveConversationId(state.activeConversationId);
    await store.saveRegion(state.region);
  }

  async function loadState() {
    state.settings = await store.loadSettings();
    state.models = await store.loadModels();
    state.activeModelId = await store.loadActiveModelId();
    state.conversations = await store.loadConversations();
    state.activeConversationId = await store.loadActiveConversationId();
    state.region = await store.loadRegion();
  }

  // === события ===============================================================

  function bindEvents() {
    el("settings-button").addEventListener("click", () => showView("settings"));
    el("settings-back-button").addEventListener("click", () => showView("chat"));
    el("close-button").addEventListener("click", () => {
      browser.sidebarAction?.close?.().catch?.(() => {});
    });
    el("add-model-button").addEventListener("click", openModelForm);
    el("remove-model-button").addEventListener("click", () => {
      const model = activeModel();
      if (model) {
        removeModel(model.id);
      }
    });
    el("model-form-cancel").addEventListener("click", () => showView("chat"));
    el("model-form-save").addEventListener("click", saveModel);
    el("send-button").addEventListener("click", send);
    el("new-chat-button").addEventListener("click", newChat);
    el("save-chat-button").addEventListener("click", saveChat);
    el("select-region-button").addEventListener("click", selectRegion);
    el("clear-region-button").addEventListener("click", clearSelectedRegion);
    el("summarize-button").addEventListener("click", () => {
      el("composer-input").value = state.t("summarizePrompt");
      send();
    });
    el("quick-images").addEventListener("change", (event) =>
      updateSettings({ sendImages: event.target.checked }),
    );
    el("quick-web-search").addEventListener("change", (event) =>
      updateSettings({ webSearch: event.target.checked }),
    );
    el("setting-send-page").addEventListener("change", (event) =>
      updateSettings({ sendPage: event.target.checked }),
    );
    el("setting-send-images").addEventListener("change", (event) =>
      updateSettings({ sendImages: event.target.checked }),
    );
    el("setting-web-search").addEventListener("change", (event) =>
      updateSettings({ webSearch: event.target.checked }),
    );
    el("setting-autofill").addEventListener("change", (event) =>
      updateSettings({ autofill: event.target.checked }),
    );
    el("setting-region-radius").addEventListener("change", (event) =>
      updateSettings({ regionRadius: Number(event.target.value) }),
    );
    el("setting-language").addEventListener("change", (event) =>
      changeLocale(event.target.value),
    );
    el("setting-theme").addEventListener("change", (event) =>
      updateSettings({ theme: event.target.value }),
    );
    el("setting-search-endpoint").addEventListener("change", (event) =>
      updateSettings({ searchEndpoint: event.target.value }),
    );
    el("setting-search-key").addEventListener("change", (event) =>
      updateSettings({ searchKey: event.target.value }),
    );

    const select = el("model-select");
    const menu = el("model-menu");
    select.addEventListener("click", () => {
      const open = menu.hidden;
      menu.hidden = !open;
      select.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.addEventListener("click", (event) => {
      const addItem = event.target.closest(".model-menu-add");
      if (addItem) {
        menu.hidden = true;
        select.setAttribute("aria-expanded", "false");
        openModelForm();
        return;
      }
      const option = event.target.closest(".model-option");
      if (option) {
        state.activeModelId = option.dataset.modelId;
        store.saveActiveModelId(state.activeModelId);
        renderModels();
      }
      menu.hidden = true;
      select.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("click", (event) => {
      if (!el("model-picker").contains(event.target)) {
        menu.hidden = true;
        select.setAttribute("aria-expanded", "false");
      }
    });
    el("composer-input").addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        send();
      }
    });
  }

  /** Точка входа: загрузить состояние, показать панель. */
  async function init() {
    await loadState();
    const loaded = await loadMessages({
      fetchImpl,
      urlFor: (path) => browser.runtime.getURL(path),
      locale: state.settings.locale,
      fallbackGet: (key) => browser.i18n?.getMessage?.(key) ?? "",
    });
    state.locale = loaded.locale;
    state.t = createTranslator(loaded.messages, loaded.fallbackGet);
    document.documentElement.lang = state.locale;
    applyThemeToDocument();
    bindEvents();
    render();
    showView("chat");
    window.matchMedia?.("(prefers-color-scheme: dark)")?.addEventListener?.(
      "change",
      applyThemeToDocument,
    );
    return state;
  }

  return {
    init,
    send,
    newChat,
    saveChat,
    selectRegion,
    clearSelectedRegion,
    saveModel,
    removeModel,
    updateSettings,
    changeLocale,
    showView,
    render,
    state,
  };
}
