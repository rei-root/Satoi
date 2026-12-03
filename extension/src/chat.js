/**
 * Диалог с моделью: сбор сообщений, потоковый ответ, инструмент поиска.
 *
 * Внутренний формат сообщения свой для расширения:
 * `{role, text, images, toolCalls, toolCallId}`. Протокол приводит его к
 * своему виду уже адаптер — здесь протокола нет.
 */

import { ChatError } from "./errors.js";
import { getAdapter, buildWebSearchTools, supportsNativeWebSearch } from "./providers/index.js";
import { parseSseStream } from "./sse.js";
import { formatResults, searchWeb } from "./search.js";
import { parseJsonSafe } from "./util.js";

/** Как ассистент оформляет действия над страницей. */
const ACTIONS_FORMAT = [
  "If the page needs you to answer or press something, return the actions as a fenced JSON block:",
  "```json",
  '{"actions": [{"type": "fill", "target": "Email", "value": "user@example.com"}]}',
  "```",
  "Types:",
  '- fill — write the value into a text field;',
  '- click — press a button or a link;',
  '- choose — select an option (radio button, checkbox, list item) by its visible name.',
  "Target is the visible name of the element, as the user would call it.",
  "Only act inside the region the user selected.",
].join(" ");

/**
 * Системный текст ассистента.
 * Текст страницы попадает сюда только когда пользователь разрешил передачу
 * страницы; картинки — только когда разрешены и они.
 */
export function buildSystemPrompt({ pageText, webSearch, autofill }) {
  const parts = [
    "You are Satoi, an assistant living in the Firefox sidebar. You answer the user about the page they are reading. Reply in the language of the user's message.",
  ];
  if (pageText) {
    parts.push(
      `The user is reading a web page. Here is the full text of that page, top to bottom:\n\n<page>\n${pageText}\n</page>`,
    );
  }
  if (webSearch) {
    parts.push(
      "You may look things up on the web with the web_search tool when the page does not contain what the user asks about.",
    );
  }
  if (autofill) {
    parts.push(ACTIONS_FORMAT);
  }
  return parts.join("\n\n");
}

/**
 * Собрать сообщения для запроса.
 * `history` — прошлые реплики без системного текста.
 */
export function buildMessages({
  history = [],
  prompt,
  pageText = "",
  images = [],
  includeImages = false,
  webSearch = false,
  autofill = false,
}) {
  const messages = [];
  const system = buildSystemPrompt({ pageText, webSearch, autofill });
  if (system) {
    messages.push({ role: "system", text: system });
  }
  for (const item of history) {
    if (item?.role === "user" || item?.role === "assistant") {
      messages.push({ role: item.role, text: String(item.text ?? "") });
    }
  }
  messages.push({
    role: "user",
    text: String(prompt ?? ""),
    images: includeImages ? images : [],
  });
  return messages;
}

/** Собрать фрагменты вызова инструмента: поток приходит по кускам. */
function collectToolCallFragments(calls, fragments) {
  for (const fragment of fragments ?? []) {
    const index = Number(fragment?.index ?? 0);
    const current = calls.get(index) ?? { id: "", name: "", arguments: "" };
    if (fragment?.id) {
      current.id = fragment.id;
    }
    const fn = fragment?.function ?? {};
    if (fn.name) {
      current.name = fn.name;
    }
    if (typeof fn.arguments === "string") {
      current.arguments += fn.arguments;
    }
    calls.set(index, current);
  }
}

/** Достать поисковый запрос из аргументов инструмента. */
export function parseSearchQuery(rawArguments) {
  const parsed = parseJsonSafe(rawArguments, null);
  if (parsed && typeof parsed.query === "string" && parsed.query.trim()) {
    return parsed.query.trim();
  }
  const text = String(rawArguments ?? "").trim();
  return text;
}

/**
 * Найти действия ассистента в тексте ответа.
 * Действия оформляются блоком ```json … ```; берётся последний такой блок.
 */
export function parseActions(text) {
  const pattern = /```(?:json)?\s*([\s\S]*?)```/g;
  let match;
  let found = null;
  while ((match = pattern.exec(String(text ?? ""))) !== null) {
    const parsed = parseJsonSafe(match[1], null);
    if (parsed && Array.isArray(parsed.actions)) {
      found = parsed.actions;
    }
  }
  return found ?? [];
}

/**
 * Разделить ответ на видимый текст и действия.
 *
 * Блок с командами — техническая часть ответа, пользователю её показывать
 * не надо: она превращается в список действий. Остальной текст — то, что
 * человек видит в переписке.
 */
export function splitActions(text) {
  const source = String(text ?? "");
  const pattern = /```(?:json)?\s*([\s\S]*?)```/g;
  const actions = [];
  let visible = "";
  let last = 0;
  let match = pattern.exec(source);
  while (match !== null) {
    const parsed = parseJsonSafe(match[1], null);
    if (parsed && Array.isArray(parsed.actions)) {
      actions.push(...parsed.actions);
      visible += source.slice(last, match.index);
      last = match.index + match[0].length;
    }
    match = pattern.exec(source);
  }
  visible += source.slice(last);
  return { text: visible.trim(), actions };
}

/** Отмена запроса: прерывание по команде пользователя. */
function isAbort(error) {
  return error?.name === "AbortError" || error?.kind === "aborted";
}

/**
 * Провести диалог с моделью.
 *
 * Ответ приходит по кускам — `onDelta` вызывается по мере поступления.
 * Если модель вызвала инструмент поиска, расширение выполняет поиск,
 * возвращает результаты модели и продолжает разговор.
 *
 * `signal` — сигнал отмены: пользователь может остановить генерацию, и
 * запрос к модели прерывается.
 */
export async function runConversation({
  model,
  history = [],
  prompt,
  pageText = "",
  images = [],
  includeImages = false,
  webSearch = false,
  autofill = false,
  fetchImpl,
  onDelta = () => {},
  onStatus = () => {},
  search = {},
  maxToolRounds = 3,
  signal,
}) {
  const adapter = getAdapter(model?.provider);
  const tools = buildWebSearchTools(model?.provider, { enabled: webSearch });
  let messages = buildMessages({
    history,
    prompt,
    pageText,
    images,
    includeImages,
    webSearch,
    autofill,
  });
  let total = "";

  for (let round = 0; round <= maxToolRounds; round += 1) {
    const request = adapter.buildChatRequest({ model, messages, tools, stream: true });
    let response;
    try {
      response = await fetchImpl(request.url, { ...request.init, signal });
    } catch (error) {
      if (isAbort(error)) {
        throw new ChatError("генерация остановлена", { kind: "aborted" });
      }
      throw new ChatError(
        `не удалось обратиться к модели: ${error?.message ?? error}`,
        { kind: "network" },
      );
    }
    if (!response || !response.ok) {
      throw new ChatError(
        `модель ответила ошибкой: HTTP ${response ? response.status : "?"}`,
        { status: response?.status ?? 0, kind: "http" },
      );
    }
    const calls = new Map();
    let roundText = "";
    try {
      for await (const event of parseSseStream(response.body)) {
        const delta = adapter.extractDelta(event);
        if (!delta) {
          continue;
        }
        if (delta.type === "text") {
          roundText += delta.text;
          total += delta.text;
          onDelta(delta.text);
        } else if (delta.type === "tool_calls") {
          collectToolCallFragments(calls, delta.toolCalls);
        }
      }
    } catch (error) {
      if (isAbort(error)) {
        throw new ChatError("генерация остановлена", { kind: "aborted" });
      }
      throw error;
    }
    const toolCalls = [...calls.values()].filter((call) => call.name);
    if (!toolCalls.length || supportsNativeWebSearch(model?.provider)) {
      break;
    }
    const toolMessages = [];
    for (const call of toolCalls) {
      const query = parseSearchQuery(call.arguments);
      onStatus({ kind: "search", query });
      const found = await searchWeb(query, { ...search, fetchImpl, signal });
      toolMessages.push({
        role: "tool",
        toolCallId: call.id,
        text: formatResults(found) || "ничего не найдено",
      });
    }
    messages = [
      ...messages,
      { role: "assistant", text: roundText, toolCalls },
      ...toolMessages,
    ];
  }
  return total;
}
