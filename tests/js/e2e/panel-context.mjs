/**
 * Контекст страницы и работа с несколькими моделями.
 *
 * Три отправки подряд: без передачи страницы, с текстом и с картинками.
 * Плюс переключение активной модели — вопрос уходит к той, к которой
 * переключились.
 */

import {
  bindModel,
  createPanelEnv,
  flush,
  sseResponse,
  waitFor,
} from "../helpers.mjs";

export async function run() {
  const env = await createPanelEnv({
    respond: () =>
      sseResponse([
        'data: {"choices":[{"delta":{"content":"ок"}}]}\n\n',
        "data: [DONE]\n\n",
      ]),
  });
  const { document, pageDocument } = env;

  const article = pageDocument.createElement("article");
  article.innerHTML =
    "<p>Секретный текст страницы.</p><img src='https://example.com/a.png' alt='Картинка' />";
  pageDocument.body.appendChild(article);

  await bindModel(document, {
    name: "First",
    provider: "openai",
    baseUrl: "https://first.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-first-key-0000",
  });
  await bindModel(document, {
    name: "Second",
    provider: "openai",
    baseUrl: "https://second.example/v1",
    modelId: "gpt-4o-mini",
    apiKey: "sk-second-key-000",
  });

  const menu = {
    options: document.querySelectorAll("#model-menu .model-option").length,
    selected: [...document.querySelectorAll("#model-menu .model-option")]
      .filter((option) => option.getAttribute("aria-selected") === "true")
      .map((option) => option.textContent),
    names: [...document.querySelectorAll("#model-menu .model-option-name")].map(
      (node) => node.textContent,
    ),
  };

  document.getElementById("model-select").click();
  document.querySelectorAll("#model-menu .model-option")[0].click();
  await flush();

  const chatCalls = () =>
    env.calls.filter((call) => call.url.includes("chat/completions"));

  const ask = async (question) => {
    const before = chatCalls().length;
    document.getElementById("composer-input").value = question;
    document.getElementById("send-button").click();
    await waitFor(() => chatCalls().length > before, { label: "запрос к модели" });
    const call = chatCalls()[chatCalls().length - 1];
    await waitFor(() => document.getElementById("send-button").disabled === false, {
      label: "завершение ответа",
    });
    return { url: call.url, body: JSON.parse(call.init.body) };
  };

  const withoutPage = await ask("без страницы");

  await env.panel.updateSettings({ sendPage: true });
  const withPage = await ask("со страницей");

  await env.panel.updateSettings({ sendImages: true });
  const withImages = await ask("с картинками");

  const lastUser = (body) => {
    const users = body.messages.filter((message) => message.role === "user");
    return users[users.length - 1];
  };

  return {
    menu,
    withoutPage: {
      url: withoutPage.url,
      systemMentionsPage: withoutPage.body.messages[0].content.includes(
        "Секретный текст страницы.",
      ),
    },
    withPage: {
      url: withPage.url,
      systemMentionsPage: withPage.body.messages[0].content.includes(
        "Секретный текст страницы.",
      ),
      userContent: lastUser(withPage.body).content,
    },
    withImages: {
      url: withImages.url,
      parts: Array.isArray(lastUser(withImages.body).content)
        ? lastUser(withImages.body).content.map((part) => part.type)
        : [],
    },
  };
}
