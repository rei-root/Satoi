/**
 * Адаптер протокола Anthropic Messages (`POST {baseUrl}/messages`).
 *
 * Отличается от OpenAI-совместимого адресом метода, заголовками
 * (`x-api-key` и `anthropic-version`) и тем, что системный текст живёт
 * отдельным полем `system`. Поиск в интернете у этого протокола встроен в
 * API: расширение отдаёт инструмент `web_search_20250305`, а поиск
 * выполняется на стороне провайдера.
 */

import { parseJsonSafe } from "../util.js";

/** Идентификатор протокола. */
export const PROVIDER = "anthropic";

/**
 * Версия API, которую запрашивает расширение.
 *
 * Зафиксирована 2023-06-01: версия до сих пор поддерживается Anthropic, и её
 * понимают шлюзы, эмулирующие Messages API. Формат запроса и потока ответа
 * между этой версией и 2026-10-21 не менялся (см. руководство по миграции
 * Anthropic), поэтому менять её оснований нет.
 */
export const API_VERSION = "2023-06-01";

/** Встроенный в API инструмент поиска. */
export const WEB_SEARCH_TOOL = {
  type: "web_search_20250305",
  name: "web_search",
  max_uses: 5,
};

/** Привести внутреннее сообщение к виду протокола. */
export function toWireMessages(messages) {
  return (messages ?? [])
    .filter((message) => message.role !== "system" && message.role !== "tool")
    .map((message) => {
      if (message.images?.length) {
        const parts = [{ type: "text", text: message.text ?? "" }];
        for (const image of message.images) {
          parts.push({
            type: "image",
            source: {
              type: "base64",
              media_type: image.mediaType,
              data: image.data,
            },
          });
        }
        return { role: message.role, content: parts };
      }
      return { role: message.role, content: message.text ?? "" };
    });
}

/**
 * Собрать запрос к модели.
 * Ключ уходит заголовком `x-api-key` — в теле запроса его нет.
 */
export function buildChatRequest({ model, messages, tools, stream = true }) {
  const base = String(model?.baseUrl ?? "").replace(/\/+$/, "");
  const system = (messages ?? [])
    .filter((message) => message.role === "system")
    .map((message) => message.text ?? "")
    .filter(Boolean)
    .join("\n\n");
  const body = {
    model: model?.modelId ?? "",
    max_tokens: 4096,
    messages: toWireMessages(messages),
    stream,
  };
  if (system) {
    body.system = system;
  }
  const wireTools = [...(tools ?? [])];
  if (wireTools.length) {
    body.tools = wireTools;
  }
  return {
    url: `${base}/messages`,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Основной способ авторизации по текущей документации Anthropic.
        Authorization: `Bearer ${model?.apiKey ?? ""}`,
        // Прежний способ: нужен шлюзам, которые знают только его.
        "x-api-key": model?.apiKey ?? "",
        "anthropic-version": API_VERSION,
      },
      body: JSON.stringify(body),
    },
  };
}

/** Достать прирост ответа из одного события потока. */
export function extractDelta(event) {
  const payload = parseJsonSafe(event?.data);
  if (!payload) {
    return null;
  }
  if (payload.type === "content_block_delta" && payload.delta?.type === "text_delta") {
    return { type: "text", text: payload.delta.text ?? "" };
  }
  return null;
}
