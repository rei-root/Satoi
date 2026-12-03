/**
 * Графика панели и управление генерацией.
 *
 * Логотипы семейств рядом с названиями моделей, иконки кнопок из файлов
 * владельца, остановка генерации, переотправка сообщения и индикатор мысли,
 * который не должен оставаться под готовым ответом.
 */

import {
  bindModel,
  createPanelEnv,
  flush,
  readMessages,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

/** Семейство → файл логотипа в расширении. */
const FAMILIES = [
  ["ChatGPT", "gpt-4o", "assets/ai/chatgpt.png"],
  ["Claude", "claude-sonnet-4-5", "assets/ai/claude.png"],
  ["DeepSeek", "deepseek-chat", "assets/ai/deepseek.png"],
  ["Gemini", "gemini-2.5-pro", "assets/ai/gemini.png"],
  ["GigaChat", "GigaChat-Pro", "assets/ai/gigachat.png"],
  ["GLM", "glm-4.6", "assets/ai/glm.png"],
  ["Grok", "grok-4", "assets/ai/grok.png"],
  ["Kimi", "moonshotai/kimi-k2", "assets/ai/kimi.png"],
  ["Meta", "meta-llama/Llama-3.3-70B", "assets/ai/meta.png"],
  ["MiniMax", "MiniMax-M3", "assets/ai/minimax.png"],
  ["Mistral", "mistral-large-latest", "assets/ai/mistral.png"],
  ["Qwen", "qwen3-max", "assets/ai/qwen.png"],
];

/** Привязать модель с заданным идентификатором. */
async function bind(document, name, modelId) {
  await bindModel(document, {
    name,
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId,
    apiKey: "sk-test-key",
  });
}

/** Значок кнопки: адрес файла. */
function iconOf(document, id) {
  const element = document.getElementById(id);
  const image =
    element?.tagName === "IMG" ? element : element?.querySelector("img");
  return image?.getAttribute("src") ?? "";
}

export async function run() {
  const env = await createPanelEnv();
  const { document } = env;

  for (const [name, modelId] of FAMILIES) {
    await bind(document, name, modelId);
  }
  await bind(document, "Своя модель", "my-local-model");

  const logos = [...document.querySelectorAll("#model-menu .model-option")].map(
    (option) => {
      const image = option.querySelector("img.model-logo");
      const light = option.querySelector("img.model-logo-dark");
      return {
        name: option.querySelector(".model-option-name").textContent,
        src: image ? image.getAttribute("src") : "",
        darkSrc: light ? light.getAttribute("src") : "",
        generic: Boolean(option.querySelector("svg.model-logo")),
      };
    },
  );

  const icons = {
    settings: iconOf(document, "settings-button"),
    close: iconOf(document, "close-button"),
    back: iconOf(document, "settings-back-button"),
    trash: iconOf(document, "remove-model-button"),
    add: iconOf(document, "add-model-button"),
    caret: iconOf(document, "model-caret"),
    send: iconOf(document, "send-button"),
    stop: iconOf(document, "stop-button"),
  };

  // У кнопки добавления модели и иконка, и подпись.
  const addLabel =
    document.getElementById("add-model-label")?.textContent ?? "";

  // Остановка генерации: ответ модели не заканчивается, пока его не остановят.
  const stopEnv = await createPanelEnv({
    respond: async (url, init) => {
      if (url.includes("chat/completions")) {
        return sseResponse(
          ['data: {"choices":[{"delta":{"content":"Начало"}}]}\n\n'],
          { open: true, signal: init.signal },
        );
      }
      return { ok: true, status: 200, json: async () => ({}), text: async () => "{}" };
    },
  });
  await bind(stopEnv.document, "Gateway", "gpt-4o");
  stopEnv.document.getElementById("composer-input").value = "Долгий вопрос";
  stopEnv.document.getElementById("send-button").click();
  await waitFor(
    () => stopEnv.document.getElementById("stop-button").hidden === false,
    { label: "кнопка остановки" },
  );
  await waitFor(
    () => readMessages(stopEnv.document).some((message) => message.text.includes("Начало")),
    { label: "первая часть ответа" },
  );
  const stopBefore = {
    stopHidden: stopEnv.document.getElementById("stop-button").hidden,
    sendHidden: stopEnv.document.getElementById("send-button").hidden,
  };
  stopEnv.document.getElementById("stop-button").click();
  await waitFor(
    () => stopEnv.document.getElementById("send-button").hidden === false,
    { label: "возврат кнопки отправки" },
  );
  const stopAfter = {
    stopHidden: stopEnv.document.getElementById("stop-button").hidden,
    sendHidden: stopEnv.document.getElementById("send-button").hidden,
    activities: [
      ...stopEnv.document.querySelectorAll("#messages .activity-item"),
    ].map((node) => node.textContent),
    texts: readMessages(stopEnv.document).map((message) => message.text),
  };

  // Переотправка сообщения: кнопка под сообщением пользователя.
  let answerCount = 0;
  const resendEnv = await createPanelEnv({
    respond: async () => {
      answerCount += 1;
      return sseResponse([
        `data: {"choices":[{"delta":{"content":"Ответ ${answerCount}"}}]}\n\n`,
        "data: [DONE]\n\n",
      ]);
    },
  });
  await bind(resendEnv.document, "Gateway", "gpt-4o");
  resendEnv.document.getElementById("composer-input").value = "Вопрос";
  resendEnv.document.getElementById("send-button").click();
  await waitFor(() => resendEnv.document.querySelector("#messages .message-resend"), {
    label: "кнопка переотправки",
  });
  await waitFor(
    () => readMessages(resendEnv.document).some((message) => message.text.includes("Ответ")),
    { label: "ответ модели" },
  );
  const resendBefore = {
    buttons: resendEnv.document.querySelectorAll("#messages .message-resend").length,
    calls: resendEnv.calls.filter((call) => call.url.includes("chat/completions"))
      .length,
    messages: readMessages(resendEnv.document).length,
    texts: readMessages(resendEnv.document).map((message) => message.text),
    activities: [
      ...resendEnv.document.querySelectorAll("#messages .activity-item"),
    ].map((node) => node.textContent),
  };
  resendEnv.document.querySelector("#messages .message-resend").click();
  await waitFor(
    () =>
      resendEnv.calls.filter((call) => call.url.includes("chat/completions")).length > 1,
    { label: "повторный запрос" },
  );
  await waitFor(
    () =>
      readMessages(resendEnv.document).some((message) =>
        message.text.includes("Ответ 2"),
      ),
    { label: "новый ответ" },
  );
  const resendAfter = {
    calls: resendEnv.calls.filter((call) => call.url.includes("chat/completions"))
      .length,
    messages: readMessages(resendEnv.document).length,
    texts: readMessages(resendEnv.document).map((message) => message.text),
  };

  return {
    logos,
    icons,
    addLabel,
    stopBefore,
    stopAfter,
    resendBefore,
    resendAfter,
  };
}
