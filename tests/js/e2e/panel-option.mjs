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

const PLAIN_BLOCK = [
  "Выбираю Нефть.",
  "",
  "```json",
  '{"actions": [{"type": "fill", "target": "Нефть", "value": "Нефть"}]}',
  "```",
].join("\n");

export async function run() {
  let round = 0;
  const env = await createPanelEnv({
    respond: (url) => {
      if (url.includes("duckduckgo")) {
        return jsonResponse({ AbstractText: "пояснение" });
      }
      round += 1;
      const block = round === 1 ? ANSWER_BLOCK : PLAIN_BLOCK;
      return sseResponse([
        `data: ${JSON.stringify({ choices: [{ delta: { content: block } }] })}\n\n`,
        "data: [DONE]\n\n",
      ]);
    },
  });
  const { document, window, pageDocument } = env;

  const option = pageDocument.createElement("div");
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
  pageDocument.body.appendChild(option);

  // Вариант ответа без всяких следов обработчика в разметке: ни поля ввода,
  // ни роли, ни onclick — как на настоящих сайтах с фреймворками.
  const plain = pageDocument.createElement("div");
  const circle = pageDocument.createElement("span");
  circle.className = "radio-circle";
  const caption = pageDocument.createElement("span");
  caption.textContent = "Нефть";
  plain.append(circle, caption);
  plain.getBoundingClientRect = () => ({
    left: 100,
    top: 200,
    width: 120,
    height: 24,
    right: 220,
    bottom: 224,
  });
  let plainClicks = 0;
  plain.addEventListener("click", () => {
    plainClicks += 1;
  });
  pageDocument.body.appendChild(plain);
  const plainClickCount = () => plainClicks;
  // В jsdom нет раскладки, поэтому положение задаём вручную — как в браузере.
  caption.getBoundingClientRect = () => ({
    left: 100,
    top: 200,
    width: 120,
    height: 24,
    right: 220,
    bottom: 224,
  });

  await bindModel(document, {
    name: "Gateway",
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-test-key",
  });
  await env.panel.updateSettings({ autofill: true });

  const picking = env.panel.selectRegion();
  await waitFor(() => pageDocument.getElementById("satoi-region-preview"), {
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

  const first = {
    clicks,
    activities: [
      ...document.querySelectorAll("#messages .message-assistant:last-child .activity-item"),
    ].map((node) => node.textContent),
  };

  // Теперь вариант без ролей и без обработчика в разметке.
  const second = await runPlainOption(env, plainClickCount);

  return {
    clicks,
    region: env.panel.state.region,
    activities: first.activities,
    body: document.querySelector("#messages .message:last-child .message-body")
      ?.textContent ?? "",
    plain: second,
  };
}

/** Вариант, в разметке которого нет ни роли, ни поля, ни onclick. */
async function runPlainOption(env, getClicks) {
  const { document } = env;
  document.getElementById("composer-input").value = "Выбери Нефть";
  document.getElementById("send-button").click();
  await waitFor(() => getClicks() > 0, { label: "нажатие по варианту без роли" });
  return {
    clicks: getClicks(),
    activities: [
      ...document.querySelectorAll("#messages .message-assistant:last-child .activity-item"),
    ].map((node) => node.textContent),
  };
}
