/**
 * Регион и автозаполнение: выбор круга на странице и заполнение полей
 * внутри него. Поле вне круга остаётся нетронутым.
 */

import {
  bindModel,
  createPanelEnv,
  readMessages,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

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
  const env = await createPanelEnv({
    respond: () =>
      sseResponse([
        'data: {"choices":[{"delta":{"content":"```json\\n{\\"actions\\":[{\\"type\\":\\"fill\\",\\"target\\":\\"Email\\",\\"value\\":\\"user@example.com\\"},{\\"type\\":\\"fill\\",\\"target\\":\\"Phone\\",\\"value\\":\\"+7999\\"}]}\\n```"}}]}\n\n',
        "data: [DONE]\n\n",
      ]),
  });
  const { document, window, pageDocument } = env;

  const form = pageDocument.createElement("div");
  form.innerHTML =
    '<input id="email" name="email" aria-label="Email" /><input id="phone" name="phone" aria-label="Phone" />';
  pageDocument.body.appendChild(form);
  place(pageDocument.getElementById("email"), 100, 100);
  place(pageDocument.getElementById("phone"), 900, 100);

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

  const region = {
    stored: env.storage.get("region"),
    status: document.getElementById("region-status").textContent,
    overlay: Boolean(pageDocument.getElementById("satoi-region-overlay")),
  };

  document.getElementById("composer-input").value = "Заполни форму";
  document.getElementById("send-button").click();
  await waitFor(
    () => pageDocument.getElementById("email").value !== "",
    { label: "заполнение поля" },
  );

  const filled = {
    email: pageDocument.getElementById("email").value,
    phone: pageDocument.getElementById("phone").value,
    messages: readMessages(document),
  };

  await env.panel.clearSelectedRegion();
  const cleared = {
    stored: env.storage.get("region"),
    overlay: Boolean(pageDocument.getElementById("satoi-region-overlay")),
  };

  return { region, filled, cleared };
}
