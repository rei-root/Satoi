/**
 * Адаптер протокола OpenAI-совместимых API (`POST {baseUrl}/chat/completions`).
 *
 * Поддерживает любой шлюз, говорящий на этом протоколе: OpenRouter, Together,
 * Groq, Ollama, LM Studio, vLLM и прочие. Ключ уходит заголовком
 * `Authorization: Bearer` и больше нигде не появляется.
 */

import { parseJsonSafe } from "../util.js";

/** Идентификатор протокола. */
export const PROVIDER = "openai";

/** Инструмент поиска: клиентский вызов, поиск выполняет расширение. */
export const WEB_SEARCH_TOOL = {
  type: "function",
  function: {
    name: "web_search",
    description:
      "Search the web for information that is not on the page and return the results.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
      },
      required: ["query"],
    },
  },
};

/** Привести внутреннее сообщение к виду протокола. */
export function toWireMessages(messages) {
  return (messages ?? []).map((message) => {
    if (message.role === "tool") {
      return {
        role: "tool",
        tool_call_id: message.toolCallId ?? "",
        content: message.text ?? "",
      };
    }
    if (message.role === "assistant" && message.toolCalls?.length) {
      return {
        role: "assistant",
        content: message.text || null,
        tool_calls: message.toolCalls.map((call) => ({
          id: call.id ?? "",
          type: "function",
          function: { name: call.name ?? "", arguments: call.arguments ?? "{}" },
        })),
      };
    }
    if (message.images?.length) {
      const parts = [{ type: "text", text: message.text ?? "" }];
      for (const image of message.images) {
        parts.push({
          type: "image_url",
          image_url: { url: `data:${image.mediaType};base64,${image.data}` },
        });
      }
      return { role: message.role, content: parts };
    }
    return { role: message.role, content: message.text ?? "" };
  });
}

/**
 * Собрать запрос к модели.
 * Ключ попадает только в заголовок `Authorization` — в теле его нет.
 */
export function buildChatRequest({ model, messages, tools, stream = true }) {
  const base = String(model?.baseUrl ?? "").replace(/\/+$/, "");
  const body = {
    model: model?.modelId ?? "",
    messages: toWireMessages(messages),
    stream,
  };
  const wireTools = [...(tools ?? [])];
  if (wireTools.length) {
    body.tools = wireTools;
    body.tool_choice = "auto";
  }
  return {
    url: `${base}/chat/completions`,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${model?.apiKey ?? ""}`,
      },
      body: JSON.stringify(body),
    },
  };
}

/** Достать прирост ответа из одного события потока. */
export function extractDelta(event) {
  const payload = parseJsonSafe(event?.data);
  const choice = payload?.choices?.[0];
  const delta = choice?.delta;
  if (!delta) {
    return null;
  }
  if (Array.isArray(delta.tool_calls) && delta.tool_calls.length) {
    return { type: "tool_calls", toolCalls: delta.tool_calls };
  }
  if (typeof delta.content === "string" && delta.content.length) {
    return { type: "text", text: delta.content };
  }
  return null;
}
