/**
 * Видимость действий ассистента: поиск в интернете, заполнение поля,
 * отказ по региону. Технический блок с командами модели в переписке не
 * показывается.
 */

import {
  bindModel,
  createPanelEnv,
  jsonResponse,
  readMessages,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

const ACTION_BLOCK = [
  "Заполняю поле.",
  "",
  "```json",
  '{"actions": [{"type": "fill", "target": "Email", "value": "user@example.com"}]}',
  "```",
].join("\n");

/** Поставить элемент в нужную точку: в jsdom нет раскладки. */
function place(element, x, y) {
  element.getBoundingClientRect = () => ({
    left: x,
    top: y,
    width: 10,
    height: 10,
    right: x + 10,
    bottom: y + 10,
  });
}

export async function run() {
  let round = 0;
  const env = await createPanelEnv({
    respond: (url) => {
      if (url.includes("duckduckgo")) {
        return jsonResponse({
          AbstractText: "Солнечно",
          AbstractURL: "https://example.com/weather",
        });
      }
      round += 1;
      if (round === 1) {
        return sseResponse([
          'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"web_search","arguments":"{\\"query\\":\\"погода в городе\\"}"}}]}}]}\n\n',
          "data: [DONE]\n\n",
        ]);
      }
      return sseResponse([
        `data: ${JSON.stringify({ choices: [{ delta: { content: ACTION_BLOCK } }] })}\n\n`,
        "data: [DONE]\n\n",
      ]);
    },
  });
  const { document, window, pageDocument } = env;

  const form = pageDocument.createElement("div");
  form.innerHTML = '<input id="email" name="email" aria-label="Email" />';
  pageDocument.body.appendChild(form);
  place(pageDocument.getElementById("email"), 100, 100);

  await bindModel(document, {
    name: "Gateway",
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-test-key",
  });
  await env.panel.updateSettings({ autofill: true, regionRadius: 60 });

  const picking = env.panel.selectRegion();
  await waitFor(() => pageDocument.getElementById("satoi-region-preview"), {
    label: "предпросмотр региона",
  });
  for (const type of ["mousedown", "mousemove", "mouseup"]) {
    pageDocument.getElementById("email").dispatchEvent(
      new window.MouseEvent(type, {
        clientX: type === "mousedown" ? 50 : 400,
        clientY: type === "mousedown" ? 50 : 400,
        button: 0,
        bubbles: true,
      }),
    );
  }
  await picking;

  document.getElementById("composer-input").value = "Заполни и найди";
  document.getElementById("send-button").click();
  await waitFor(() => pageDocument.getElementById("email").value !== "", {
    label: "заполнение поля",
  });

  const withRegion = {
    activities: [
      ...document.querySelectorAll("#messages .message-assistant:last-child .activity-item"),
    ].map((node) => node.textContent),
    body: document.querySelector("#messages .message:last-child .message-body")
      ?.textContent ?? "",
    filled: pageDocument.getElementById("email").value,
  };

  // Без региона поле трогать нельзя — и пользователь должен это увидеть.
  await env.panel.clearSelectedRegion();
  pageDocument.getElementById("email").value = "";
  document.getElementById("composer-input").value = "Снова";
  document.getElementById("send-button").click();
  await waitFor(
    () =>
      [...document.querySelectorAll("#messages .message-assistant:last-child .activity-item")].some(
        (node) => node.textContent.includes("region"),
      ),
    { label: "ответ без региона" },
  );

  const withoutRegion = {
    activities: [
      ...document.querySelectorAll("#messages .message-assistant:last-child .activity-item"),
    ].map((node) => node.textContent),
    filled: pageDocument.getElementById("email").value,
  };

  return {
    withRegion,
    withoutRegion,
    showsTechnicalBlock:
      withRegion.body.includes("```") || withRegion.body.includes("actions"),
  };
}
