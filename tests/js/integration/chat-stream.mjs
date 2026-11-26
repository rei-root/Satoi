/**
 * Разговор с моделью: потоковый ответ и вызов инструмента поиска.
 */

import { runConversation } from "../../../extension/src/chat.js";
import { jsonResponse, sseResponse } from "../helpers.mjs";

const MODEL = {
  id: "m1",
  name: "Gateway",
  provider: "openai",
  baseUrl: "https://gateway.example/v1",
  modelId: "gpt-4o",
  apiKey: "sk-test-key",
};

export async function run() {
  const calls = [];
  const deltas = [];
  const statuses = [];

  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.includes("duckduckgo")) {
      return jsonResponse({
        Heading: "Погода",
        AbstractText: "Солнечно",
        AbstractURL: "https://example.com/weather",
      });
    }
    if (calls.length === 1) {
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"Смотрю."}}]}\n\n',
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"web_search","arguments":"{\\"query\\":\\"погода\\"}"}}]}}]}\n\n',
        "data: [DONE]\n\n",
      ]);
    }
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"Солнечно."}}]}\n\n',
      "data: [DONE]\n\n",
    ]);
  };

  const text = await runConversation({
    model: MODEL,
    prompt: "какая погода?",
    webSearch: true,
    fetchImpl,
    onDelta: (chunk) => deltas.push(chunk),
    onStatus: (status) => statuses.push(status),
    search: { backend: "duckduckgo" },
  });

  const chatCalls = calls.filter((call) => !call.url.includes("duckduckgo"));
  const firstBody = JSON.parse(chatCalls[0].init.body);
  const secondBody = chatCalls[1] ? JSON.parse(chatCalls[1].init.body) : null;

  return {
    text,
    deltas,
    statuses,
    statusKinds: statuses.map((status) => status?.kind ?? status),
    statusQueries: statuses.map((status) => status?.query ?? ""),
    callUrls: calls.map((call) => call.url),
    firstBody,
    secondBody,
    toolNames: firstBody.tools?.map((tool) => tool.function?.name) ?? [],
    toolResultInSecondBody: secondBody?.messages?.some((message) => message.role === "tool") ?? false,
  };
}
