/**
 * Ассистент выбирает вариант ответа: вариант на странице — не поле ввода, а
 * элемент с ролью, и заполнить его нельзя — его можно только нажать.
 */

import {
  bindModel,
  createPanelEnv,
  jsonResponse,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

const ANSWER_BLOCK = [
  "Выбираю правильный вариант.",
  "",
  "```json",
  '{"actions": [{"type": "fill", "target": "Электромагнитные", "value": "Электромагнитные"}]}',
  "```",
].join("\n");

export async function run() {
  const env = await createPanelEnv({
    respond: (url) => {
      if (url.includes("duckduckgo")) {
        return jsonResponse({ AbstractText: "пояснение" });
      }
      return sseResponse([
        `data: ${JSON.stringify({ choices: [{ delta: { content: ANSWER_BLOCK } }] })}\n\n`,
        "data: [DONE]\n\n",
      ]);
    },
  });
  const { document, window } = env;

  const option = document.createElement("div");
  option.setAttribute("role", "radio");
  option.setAttribute("aria-label", "Электромагнитные");
  option.textContent = "Электромагнитные";
  option.getBoundingClientRect = () => ({
    left: 100,
    top: 100,
    width: 120,
    height: 24,
    right: 220,
    bottom: 124,
  });
  let clicks = 0;
  option.addEventListener("click", () => {
    clicks += 1;
  });
  document.body.appendChild(option);

  await bindModel(document, {
    name: "Gateway",
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-test-key",
  });
  await env.panel.updateSettings({ autofill: true });

  const picking = env.panel.selectRegion();
  await waitFor(() => document.getElementById("satoi-region-preview"), {
    label: "предпросмотр региона",
  });
  option.dispatchEvent(
    new window.MouseEvent("mousedown", {
      clientX: 50,
      clientY: 50,
      button: 0,
      bubbles: true,
    }),
  );
  option.dispatchEvent(
    new window.MouseEvent("mousemove", {
      clientX: 400,
      clientY: 400,
      button: 0,
      bubbles: true,
    }),
  );
  option.dispatchEvent(
    new window.MouseEvent("mouseup", {
      clientX: 400,
      clientY: 400,
      button: 0,
      bubbles: true,
    }),
  );
  await picking;

  document.getElementById("composer-input").value = "Ответь сам";
  document.getElementById("send-button").click();
  await waitFor(() => clicks > 0, { label: "нажатие по варианту" });

  return {
    clicks,
    region: env.panel.state.region,
    activities: [
      ...document.querySelectorAll("#messages .message-assistant:last-child .activity-item"),
    ].map((node) => node.textContent),
    body: document.querySelector("#messages .message:last-child .message-body")
      ?.textContent ?? "",
  };
}
