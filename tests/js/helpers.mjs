/**
 * Общие приспособления для тестов расширения.
 *
 * Здесь живёт подмена платформы браузера: хранилище, вкладки, выполнение
 * кода в странице и ответы API. Логика расширения при этом остаётся
 * настоящей — подменяется только браузер.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

import { createPanel } from "../../extension/src/panel.js";
import { createStore } from "../../extension/src/store.js";

/** Корень репозитория. */
export const ROOT = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));

/** Ответ с потоком событий SSE. */
export function sseResponse(chunks, { status = 200, open = false, signal = null } = {}) {
  const encoder = new TextEncoder();
  return {
    ok: status >= 200 && status < 300,
    headers: { get: () => "text/event-stream" },
    status,
    async text() {
      return chunks.join("");
    },
    async json() {
      throw new Error("поток не разбирается как JSON");
    },
    async arrayBuffer() {
      return new TextEncoder().encode(chunks.join("")).buffer;
    },
    body: new ReadableStream({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        if (open) {
          // Поток не закрывается: ответ модели «думает». Отмена запроса
          // обрывает его, как это делает настоящий fetch.
          signal?.addEventListener("abort", () => {
            controller.error(
              new DOMException("The operation was aborted.", "AbortError"),
            );
          });
          return;
        }
        controller.close();
      },
    }),
  };
}

/** Ответ с телом JSON. */
export function jsonResponse(body, { status = 200, headers = {} } = {}) {
  const text = JSON.stringify(body);
  const map = new Map(
    Object.entries({ "content-type": "application/json", ...headers }).map(
      ([key, value]) => [key.toLowerCase(), value],
    ),
  );
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => map.get(String(name).toLowerCase()) ?? null },
    async text() {
      return text;
    },
    async json() {
      return JSON.parse(text);
    },
    async arrayBuffer() {
      return new TextEncoder().encode(text).buffer;
    },
  };
}

/** Пропустить микрозадачи и один такт — ждать завершения обработчика. */
export async function flush(times = 3) {
  for (let index = 0; index < times; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Дождаться условия или честно упасть по таймауту. */
export async function waitFor(predicate, { timeout = 4000, label = "условие" } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await predicate();
    if (value) {
      return value;
    }
    if (Date.now() > deadline) {
      throw new Error(`не дождались: ${label}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/**
 * Поднять панель в настоящем DOM.
 *
 * Разметка берётся из `extension/panel/panel.html` — та же, что в браузере.
 * `respond` вызывается для сетевых запросов к API; запросы к файлам
 * расширения отдаются с диска.
 *
 * Панель и страница — это РАЗНЫЕ документы, как в браузере: панель живёт в
 * сайдбаре, страница — во вкладке. Если делить один документ, текст переписки
 * панели попадает в список элементов страницы, и тесты врут.
 */
export async function createPanelEnv({ storage = {}, respond = null, pageHtml = null } = {}) {
  const panelHtml = await readFile(
    path.join(ROOT, "extension/panel/panel.html"),
    "utf8",
  );
  const dom = new JSDOM(panelHtml, {
    url: "moz-extension://test/panel/panel.html",
  });
  const { window } = dom;
  const pageDom = new JSDOM(pageHtml ?? "<!DOCTYPE html><html><body></body></html>", {
    url: "https://example.com/",
  });
  const pageDocument = pageDom.window.document;
  const calls = [];
  const local = new Map(Object.entries(storage));

  const browser = {
    storage: {
      local: {
        async get(key) {
          return local.has(key) ? { [key]: local.get(key) } : {};
        },
        async set(items) {
          for (const [name, value] of Object.entries(items)) {
            local.set(name, value);
          }
        },
        async remove(key) {
          local.delete(key);
        },
      },
    },
    tabs: {
      async query() {
        return [{ id: 1, url: "https://example.com/", title: "Example" }];
      },
    },
    scripting: {
      async executeScript({ func, args = [] }) {
        const previousDocument = globalThis.document;
        const previousWindow = globalThis.window;
        globalThis.document = pageDocument;
        globalThis.window = pageDom.window;
        try {
          return [{ frameId: 0, result: await func(...args) }];
        } finally {
          globalThis.document = previousDocument;
          globalThis.window = previousWindow;
        }
      },
    },
    runtime: {
      getURL: (relative) => `moz-extension://test/${relative}`,
    },
    i18n: {
      getMessage: (key) => `browser:${key}`,
    },
    sidebarAction: {
      async close() {},
    },
  };

  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const localFile = /^moz-extension:\/\/test\/(.*)$/.exec(url);
    if (localFile) {
      const body = await readFile(
        path.join(ROOT, "extension", localFile[1]),
        "utf8",
      );
      return jsonResponse(JSON.parse(body), {
        headers: { "content-type": "application/json" },
      });
    }
    if (respond) {
      return respond(url, init, calls);
    }
    return jsonResponse({});
  };

  const store = createStore(browser);
  const panel = createPanel({
    document: window.document,
    window,
    browser,
    fetchImpl,
    store,
  });
  await panel.init();

  return {
    window,
    document: window.document,
    page: pageDom.window,
    pageDocument,
    browser,
    fetchImpl,
    calls,
    store,
    panel,
    storage: local,
  };
}

/** Привязать модель через форму панели. */
export async function bindModel(document, { name, provider, baseUrl, modelId, apiKey }) {
  document.getElementById("add-model-button").click();
  document.getElementById("field-name").value = name;
  document.getElementById("field-provider").value = provider;
  document.getElementById("field-base-url").value = baseUrl;
  document.getElementById("field-model-id").value = modelId;
  document.getElementById("field-api-key").value = apiKey;
  document.getElementById("model-form-save").click();
  await flush();
}

/** Тексты сообщений в ленте. */
export function readMessages(document) {
  return [...document.querySelectorAll("#messages .message")].map((node) => ({
    role: node.querySelector(".message-role").textContent,
    text: node.querySelector(".message-body").textContent,
  }));
}
