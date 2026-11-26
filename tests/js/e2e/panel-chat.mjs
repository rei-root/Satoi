/**
 * Чат в панели: отправка вопроса, потоковый ответ, отсутствие модели.
 */

import {
  bindModel,
  createPanelEnv,
  flush,
  readMessages,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

export async function run() {
  let gate = null;
  const env = await createPanelEnv({
    respond: async (url) => {
      if (gate) {
        await gate;
      }
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"Привет"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":", мир"}}]}\n\n',
        "data: [DONE]\n\n",
      ]);
    },
  });
  const { document } = env;

  document.getElementById("composer-input").value = "Привет";
  document.getElementById("send-button").click();
  await waitFor(
    () => readMessages(document).length > 0,
    { label: "сообщение без модели" },
  );

  const withoutModel = {
    messages: readMessages(document),
    apiCalls: env.calls.filter((call) => call.url.includes("chat/completions"))
      .length,
  };

  await bindModel(document, {
    name: "Gateway",
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-test-key",
  });

  document.getElementById("composer-input").value = "Ещё вопрос";
  document.getElementById("send-button").click();
  await waitFor(
    () => readMessages(document).some((message) => message.text.includes("мир")),
    { label: "ответ модели" },
  );
  await waitFor(
    () => readMessages(document).some((message) => message.text.includes("Ещё вопрос")),
    { label: "вторая реплика" },
  );

  const request = env.calls.find((call) => call.url.includes("chat/completions"));
  const body = request ? JSON.parse(request.init.body) : null;

  // Пока ответ не пришёл, панель должна оставаться живой: настройки
  // открываются, кнопки отвечают.
  let release = null;
  gate = new Promise((resolve) => {
    release = resolve;
  });
  document.getElementById("composer-input").value = "Долгий вопрос";
  document.getElementById("send-button").click();
  await flush(5);
  document.getElementById("settings-button").click();
  const duringRequest = {
    settingsOpened: document.getElementById("view-settings").hidden === false,
    sendDisabled: document.getElementById("send-button").disabled,
    composerCleared: document.getElementById("composer-input").value === "",
  };
  release();
  gate = null;
  await waitFor(
    () => readMessages(document).some((message) => message.text.includes("Долгий вопрос")),
    { label: "долгий ответ" },
  );

  return {
    withoutModel,
    messages: readMessages(document),
    requestUrl: request?.url ?? "",
    requestHeaders: request?.init?.headers ?? {},
    requestBody: body,
    keyInBody: request ? request.init.body.includes("sk-test-key") : false,
    storedConversations: env.storage.get("conversations")?.length ?? 0,
    duringRequest,
  };
}
