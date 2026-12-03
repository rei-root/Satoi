/**
 * Панель: переписка с моделью, меню моделей, экран настроек.
 *
 * Логика панели живёт здесь, а не в `panel/panel.js`: так её можно собрать
 * в тесте с настоящим DOM (jsdom) и настоящими подменёнными API браузера.
 * `panel/panel.js` — тонкая точка входа, которая подставляет настоящие API.
 */

import { planActions } from "./autofill.js";
import { runConversation, splitActions } from "./chat.js";
import { buildContextPayload, loadImageDataUris } from "./context.js";
import { explainError } from "./errors.js";
import { createTranslator, loadMessages, normalizeLocale } from "./locale.js";
import { createLogo } from "./logos.js";
import { renderMarkdown } from "./markdown.js";
import { maskKey, normalizeBinding, validateBinding } from "./models.js";
import { normalizeRegion } from "./region.js";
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
    controller: null,
  };

  const el = (id) => document.getElementById(id);

  /** Адрес файла расширения: логотипы и иконки лежат рядом с кодом. */
  const urlFor = (path) => browser.runtime.getURL(path);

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
    el("add-model-label").textContent = t("addModelButton");
    el("add-model-button").title = t("addModelButton");
    el("add-model-button").setAttribute("aria-label", t("addModelButton"));
    el("remove-model-button").title = t("removeModelButton");
    el("remove-model-button").setAttribute("aria-label", t("removeModelButton"));
    el("composer-input").placeholder = t("composerPlaceholder");
    el("send-button-label").textContent = t("sendButton");
    el("stop-button-label").textContent = t("stopButton");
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
    logo.replaceChildren(...(model ? [createLogo(document, model.family, urlFor)] : []));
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
      logoBox.replaceChildren(createLogo(document, item.family, urlFor));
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

  function messageNode(message, index = -1) {
    const node = document.createElement("div");
    node.className =
      message.role === "user" ? "message message-user" : "message message-assistant";
    if (message.error) {
      node.classList.add("message-error");
    }
    const role = document.createElement("div");
    role.className = "message-role";
    role.textContent =
      message.role === "user" ? state.t("youLabel") : state.t("assistantLabel");
    node.appendChild(role);

    const body = document.createElement("div");
    body.className = "message-body";
    if (message.error) {
      const title = document.createElement("div");
      title.className = "error-title";
      title.textContent = message.error.title;
      const detail = document.createElement("div");
      detail.className = "error-detail";
      detail.textContent = message.error.detail;
      body.append(title, detail);
    } else if (message.role === "assistant") {
      body.appendChild(renderMarkdown(document, message.text ?? ""));
    } else {
      body.textContent = message.text ?? "";
    }
    node.appendChild(body);

    const activities = activitiesNode(message);
    if (activities) {
      node.appendChild(activities);
    }

    if (message.role === "user") {
      node.appendChild(messageActionsNode(index));
    }
    return node;
  }

  /** Кнопка переотправки под сообщением пользователя. */
  function messageActionsNode(index) {
    const actions = document.createElement("div");
    actions.className = "message-actions";
    const resend = document.createElement("button");
    resend.type = "button";
    resend.className = "icon-button message-resend";
    resend.title = state.t("resendButton");
    resend.setAttribute("aria-label", state.t("resendButton"));
    resend.dataset.resendIndex = String(index);
    const icon = document.createElement("img");
    icon.className = "icon icon-mono";
    icon.src = urlFor("icons/refresh.png");
    icon.alt = "";
    icon.width = 14;
    icon.height = 14;
    resend.appendChild(icon);
    actions.appendChild(resend);
    return actions;
  }

  /** Список действий ассистента под ответом. */
  function activitiesNode(message) {
    if (!message.activities?.length) {
      return null;
    }
    const list = document.createElement("ul");
    list.className = "activity";
    for (const item of message.activities) {
      const entry = document.createElement("li");
      entry.className = `activity-item activity-${item.kind}`;
      entry.textContent = item.text;
      list.appendChild(entry);
    }
    return list;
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
    for (const [index, message] of conversation.messages.entries()) {
      box.appendChild(messageNode(message, index));
    }
    box.scrollTop = box.scrollHeight;
  }

  function renderSettings() {
    el("setting-send-page").checked = state.settings.sendPage;
    el("setting-send-images").checked = state.settings.sendImages;
    el("setting-web-search").checked = state.settings.webSearch;
    el("setting-autofill").checked = state.settings.autofill;
    el("setting-language").value = state.settings.locale;
    el("setting-theme").value = state.settings.theme;
    el("setting-search-endpoint").value = state.settings.searchEndpoint;
    el("setting-search-key").value = state.settings.searchKey;
    el("quick-images").checked = state.settings.sendImages;
    el("quick-web-search").checked = state.settings.webSearch;
  }

  /** Строка состояния: чем ассистент занят сейчас. */
  function setStatus(text) {
    const status = el("status");
    if (status) {
      status.textContent = text ?? "";
    }
  }

  /**
   * Показать, что идёт генерация: вместо «Отправить» — «Остановить».
   * Кнопка отправки при этом остаётся недоступной, чтобы вопрос не ушёл дважды.
   */
  function setBusy(busy) {
    el("send-button").hidden = busy;
    el("send-button").disabled = busy;
    el("stop-button").hidden = !busy;
  }

  function renderRegion() {
    const status = el("region-status");
    if (state.region) {
      status.textContent = state.t("regionSelected", {
        x: Math.round(state.region.x),
        y: Math.round(state.region.y),
        width: Math.round(state.region.width),
        height: Math.round(state.region.height),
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
    setStatus(state.busy ? state.t("statusThinking") : state.t("statusIdle"));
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

  /** Отправить вопрос активной модели: текст берётся из композера. */
  async function send() {
    const prompt = el("composer-input").value.trim();
    if (!prompt) {
      return;
    }
    await ask(prompt, { clearComposer: true });
  }

  /**
   * Задать вопрос активной модели.
   *
   * `prompt` — текст вопроса: из композера или из уже отправленного
   * сообщения (переотправка). `answerIndex` — индекс прежнего ответа,
   * который заменяется новым: при переотправке вопрос остаётся на месте,
   * а ответ модели встаёт на его место. Пока идёт ответ, кнопка отправки
   * уступает место кнопке остановки.
   */
  async function ask(prompt, { clearComposer = false, answerIndex = -1 } = {}) {
    if (state.busy) {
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
    if (clearComposer) {
      el("composer-input").value = "";
    }
    state.busy = true;
    state.controller = new AbortController();
    setBusy(true);
    setStatus(state.t("statusThinking"));

    const conversation = currentConversation();
    const answer = { role: "assistant", text: "", activities: [] };
    let history;
    let answerPosition;
    if (answerIndex >= 0) {
      // Переотправка: прежний ответ заменяется новым, вопрос остаётся.
      conversation.messages[answerIndex] = answer;
      answerPosition = answerIndex;
      history = conversation.messages
        .slice(0, answerIndex - 1)
        .filter((message) => !message.notice);
    } else {
      conversation.messages.push({ role: "user", text: prompt });
      conversation.messages.push(answer);
      answerPosition = conversation.messages.length - 1;
      history = conversation.messages.slice(0, -2).filter((message) => !message.notice);
    }
    answer.activities.push({
      kind: "thinking",
      text: state.t("activityThinking"),
    });
    renderMessages();

    let pageContext = { title: "", url: "", text: "", images: [] };
    if (state.settings.sendPage) {
      pageContext = (await runOnPage(collectPageContext)) ?? pageContext;
    }
    const loaded = state.settings.sendImages
      ? await loadImageDataUris(pageContext.images, fetchImpl)
      : { images: [], skipped: [] };
    if (loaded.skipped.length) {
      answer.activities.push({
        kind: "image-skipped",
        text: state.t("activityImageSkipped", { count: loaded.skipped.length }),
      });
      renderMessages();
    }
    const payload = buildContextPayload({
      pageContext,
      sendPage: state.settings.sendPage,
      sendImages: state.settings.sendImages,
      images: loaded.images,
    });

    try {
      await runConversation({
        model,
        history,
        prompt,
        pageText: payload.text,
        images: payload.images,
        includeImages: state.settings.sendImages,
        webSearch: state.settings.webSearch,
        autofill: state.settings.autofill,
        fetchImpl,
        signal: state.controller.signal,
        search: {
          backend: state.settings.searchEndpoint ? "custom" : "duckduckgo",
          endpoint: state.settings.searchEndpoint,
          apiKey: state.settings.searchKey,
        },
        onDelta: (chunk) => {
          answer.text += chunk;
          dropThinking(answer);
          updateLastMessage(answer, answerPosition);
        },
        onStatus: (status) => {
          if (status?.kind === "search") {
            answer.activities.push({
              kind: "search",
              text: state.t("activitySearch", { query: status.query ?? "" }),
            });
            renderMessages();
          }
        },
      });
    } catch (error) {
      if (error?.kind === "aborted") {
        // Пользователь остановил генерацию: пришедшая часть ответа остаётся.
        answer.activities.push({
          kind: "stopped",
          text: state.t("answerStopped"),
        });
        dropThinking(answer);
        finishRequest();
        renderMessages();
        await persist();
        return;
      }
      const explanation = explainError(error, {
        hasImages: payload.images.length > 0,
      });
      answer.text = "";
      answer.error = {
        title: state.t(explanation.titleKey),
        detail: state.t(explanation.detailKey),
      };
      dropThinking(answer);
      finishRequest();
      renderMessages();
      await persist();
      return;
    }

    // Технические команды модели пользователю не показываются: они
    // превращаются в список действий.
    const split = splitActions(answer.text);
    answer.text = split.text;

    if (split.actions.length) {
      await applyAssistantActions(split.actions, answer.activities);
    }

    if (!answer.text && !answer.activities.some((item) => item.kind !== "thinking")) {
      const explanation = explainError({ kind: "empty" });
      answer.error = {
        title: state.t(explanation.titleKey),
        detail: state.t(explanation.detailKey),
      };
    }

    dropThinking(answer);
    finishRequest();
    renderMessages();
    await persist();
  }

  /**
   * Убрать индикатор мысли.
   * Он живёт, пока ответа нет: как только пришёл текст, надпись «Думаю...»
   * под ответом больше не нужна.
   */
  function dropThinking(answer) {
    const index = answer.activities.findIndex((item) => item.kind === "thinking");
    if (index !== -1) {
      answer.activities.splice(index, 1);
    }
  }

  /** Завершить запрос: панель снова готова к вопросу. */
  function finishRequest() {
    state.busy = false;
    state.controller = null;
    setBusy(false);
    setStatus(state.t("statusIdle"));
  }

  /**
   * Обновить сообщение на лету: текст и список действий.
   * `index` — положение сообщения в ленте: ответ может прийти не в конец
   * (переотправка заменяет прежний ответ на месте).
   */
  function updateLastMessage(message, index = -1) {
    const last = el("messages").children[index] ?? el("messages").lastElementChild;
    if (!last) {
      return;
    }
    const body = last.querySelector(".message-body");
    if (body) {
      body.textContent = "";
      body.appendChild(renderMarkdown(document, message.text));
    }
    last.querySelector(".activity")?.remove();
    const activities = activitiesNode(message);
    if (activities) {
      last.appendChild(activities);
    }
  }

  /**
   * Применить действия ассистента и рассказать пользователю, что вышло.
   * Молчать нельзя: ассистент обещает в ответе, что напишет в поле, — и
   * пользователь должен видеть, выполнено это или нет.
   */
  async function applyAssistantActions(actions, activities) {
    if (!state.settings.autofill) {
      activities.push({
        kind: "autofill-off",
        text: state.t("activityAutofillOff"),
      });
      return;
    }
    if (!state.region) {
      activities.push({
        kind: "no-region",
        text: state.t("activityNoRegion"),
      });
      return;
    }
    const fields = (await runOnPage(collectFields)) ?? [];
    const plan = planActions({ actions, fields, region: state.region });
    for (const item of plan.apply) {
      activities.push({
        kind: item.type === "click" ? "click" : "fill",
        text: state.t(
          item.type === "click" ? "activityClick" : "activityFill",
          { field: item.fieldLabel || item.selector },
        ),
      });
    }
    for (const item of plan.rejected) {
      const field = String(item.action?.target ?? "");
      if (item.reason === "no_region") {
        activities.push({ kind: "no-region", text: state.t("activityNoRegion") });
      } else if (item.reason === "outside_region") {
        activities.push({
          kind: "skipped",
          text: state.t("activitySkippedRegion", { field }),
        });
      } else {
        activities.push({
          kind: "not-found",
          text: state.t("activityNotFound", { field }),
        });
      }
    }
    if (!plan.apply.length) {
      return;
    }
    const result = await runOnPage(applyFieldActions, [plan.apply]);
    const done = result?.applied ?? [];
    for (const item of plan.apply) {
      if (!done.some((entry) => entry.selector === item.selector)) {
        continue;
      }
      activities.push({
        kind: item.type === "click" ? "clicked" : "filled",
        text: state.t(
          item.type === "click" ? "activityClicked" : "activityFilled",
          { field: item.fieldLabel || item.selector },
        ),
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

  /** Включить выбор региона и дождаться, пока пользователь его нарисует. */
  async function selectRegion() {
    const started = await runOnPage(startRegionPicker);
    if (!started) {
      return;
    }
    for (let attempt = 0; attempt < 75; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const region = await runOnPage(readRegion);
      if (region) {
        state.region = normalizeRegion(region);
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
    state.region = normalizeRegion(await store.loadRegion());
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
    el("stop-button").addEventListener("click", () => {
      state.controller?.abort();
    });
    el("messages").addEventListener("click", (event) => {
      const button = event.target.closest("[data-resend-index]");
      if (!button) {
        return;
      }
      const index = Number(button.dataset.resendIndex);
      const conversation = currentConversation();
      const question = conversation.messages[index];
      if (!question || question.role !== "user") {
        return;
      }
      const answerIndex = index + 1;
      const answer = conversation.messages[answerIndex];
      if (!answer || answer.role !== "assistant") {
        // Ответа ещё нет — спрашиваем заново, отдельной парой сообщений.
        ask(question.text);
        return;
      }
      ask(question.text, { answerIndex });
    });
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
    ask,
    stop: () => state.controller?.abort(),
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
