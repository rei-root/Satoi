/**
 * Показ ответа: разметка должна превращаться в элементы, а не оставаться
 * исходным текстом с символами.
 */

import {
  bindModel,
  createPanelEnv,
  readMessages,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

const ANSWER = [
  "Ответ: **вычеркиваем**",
  "",
  "1. **Первый пункт** — длинный текст",
  "2. Второй пункт",
  "",
  "- маркер первый",
  "- маркер второй",
  "",
  "### Заголовок раздела",
  "",
  "Обычный текст с `кодом` и [ссылкой](https://example.com).",
].join("\n");

export async function run() {
  const env = await createPanelEnv({
    respond: () =>
      sseResponse([
        `data: ${JSON.stringify({ choices: [{ delta: { content: ANSWER } }] })}\n\n`,
        "data: [DONE]\n\n",
      ]),
  });
  const { document } = env;

  await bindModel(document, {
    name: "Gateway",
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-test-key",
  });

  document.getElementById("composer-input").value = "Покажи разметку";
  document.getElementById("send-button").click();
  await waitFor(
    () => readMessages(document).some((message) => message.text.includes("вычеркиваем")),
    { label: "ответ с разметкой" },
  );

  const body = document.querySelector("#messages .message:last-child .message-body");
  return {
    strongs: [...document.querySelectorAll("#messages .message-body strong")].map(
      (node) => node.textContent,
    ),
    ems: [...document.querySelectorAll("#messages .message-body em")].map(
      (node) => node.textContent,
    ),
    orderedItems: document.querySelectorAll("#messages .message-body ol li").length,
    bulletItems: document.querySelectorAll("#messages .message-body ul li").length,
    headings: document.querySelectorAll("#messages .message-body h3").length,
    codes: document.querySelectorAll("#messages .message-body code").length,
    links: document.querySelectorAll("#messages .message-body a").length,
    rawMarkers: body.textContent.includes("**"),
    text: body.textContent,
  };
}
