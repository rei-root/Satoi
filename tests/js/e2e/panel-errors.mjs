/**
 * Ошибка модели: пользователь должен увидеть, что ассистент остановился, и
 * причину человеческим языком — без технических кодов.
 */

import {
  bindModel,
  createPanelEnv,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

/** Ответ провайдера с ошибкой. */
function failingResponse(status) {
  return {
    ok: false,
    status,
    headers: { get: () => "application/json" },
    async text() {
      return JSON.stringify({ error: { message: "invalid api key" } });
    },
    async json() {
      return { error: { message: "invalid api key" } };
    },
  };
}

export async function run() {
  const env = await createPanelEnv({
    respond: () => failingResponse(401),
  });
  const { document } = env;

  await bindModel(document, {
    name: "Gateway",
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-wrong-key",
  });

  document.getElementById("composer-input").value = "Привет";
  document.getElementById("send-button").click();
  await waitFor(
    () => document.querySelector("#messages .message-error"),
    { label: "сообщение об ошибке" },
  );

  const message = document.querySelector("#messages .message:last-child");
  const body = message.querySelector(".message-body").textContent;

  return {
    hasErrorClass: message.classList.contains("message-error"),
    title: message.querySelector(".error-title")?.textContent ?? "",
    detail: message.querySelector(".error-detail")?.textContent ?? "",
    body,
    mentionsStatus: body.includes("401"),
    mentionsHttp: body.toLowerCase().includes("http"),
    mentionsRawKey: body.includes("sk-wrong-key"),
    sendEnabled: document.getElementById("send-button").disabled === false,
    activityItems: [...document.querySelectorAll("#messages .activity-item")].map(
      (node) => node.textContent,
    ),
  };
}
