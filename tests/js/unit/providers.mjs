/** Протоколы провайдеров: адрес, заголовки, тело запроса. */

import * as anthropic from "../../../extension/src/providers/anthropic.js";
import * as openai from "../../../extension/src/providers/openai.js";
import {
  buildWebSearchTools,
  getAdapter,
  supportsNativeWebSearch,
} from "../../../extension/src/providers/index.js";

const KEY = "sk-ant-api03-0123456789";

export function run() {
  const anthropicModel = {
    id: "m1",
    name: "Claude",
    provider: "anthropic",
    baseUrl: "https://api.anthropic.com",
    modelId: "claude-sonnet-4-5",
    apiKey: KEY,
  };
  const openaiModel = {
    ...anthropicModel,
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
  };

  const anthropicRequest = anthropic.buildChatRequest({
    model: anthropicModel,
    messages: [
      { role: "system", text: "system text" },
      { role: "user", text: "hello", images: [{ mediaType: "image/png", data: "AAA" }] },
    ],
    tools: [],
    stream: true,
  });
  const openaiRequest = openai.buildChatRequest({
    model: openaiModel,
    messages: [{ role: "user", text: "hello" }],
    tools: [openai.WEB_SEARCH_TOOL],
    stream: true,
  });

  return {
    anthropicUrl: anthropicRequest.url,
    anthropicHeaders: anthropicRequest.init.headers,
    anthropicAuthorization: anthropicRequest.init.headers.Authorization,
    anthropicBody: JSON.parse(anthropicRequest.init.body),
    anthropicKeyInBody: anthropicRequest.init.body.includes(KEY),
    openaiUrl: openaiRequest.url,
    openaiHeaders: openaiRequest.init.headers,
    openaiBody: JSON.parse(openaiRequest.init.body),
    openaiKeyInBody: openaiRequest.init.body.includes(KEY),
    adapterFallback: getAdapter("nonsense").PROVIDER,
    adapterAnthropic: getAdapter("anthropic").PROVIDER,
    nativeSearch: {
      anthropic: supportsNativeWebSearch("anthropic"),
      openai: supportsNativeWebSearch("openai"),
    },
    tools: {
      anthropic: buildWebSearchTools("anthropic", { enabled: true }),
      openai: buildWebSearchTools("openai", { enabled: true }),
      off: buildWebSearchTools("openai", { enabled: false }),
    },
  };
}
