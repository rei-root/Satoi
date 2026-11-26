/** Сборка сообщений: что уходит в модель, а что нет. */

import {
  buildMessages,
  buildSystemPrompt,
  parseActions,
  parseSearchQuery,
} from "../../../extension/src/chat.js";
import { buildContextPayload } from "../../../extension/src/context.js";

export function run() {
  const pageContext = {
    title: "Документ",
    url: "https://example.com/doc",
    text: "Текст страницы целиком.",
    images: [{ src: "https://example.com/a.png", alt: "Картинка" }],
  };
  const image = { mediaType: "image/png", data: "AAA" };

  return {
    withoutPage: buildMessages({ prompt: "вопрос" }),
    withPage: buildMessages({ prompt: "вопрос", pageText: "Текст страницы целиком." }),
    withImages: buildMessages({
      prompt: "вопрос",
      pageText: "Текст страницы целиком.",
      images: [image],
      includeImages: true,
    }),
    withImagesOff: buildMessages({
      prompt: "вопрос",
      pageText: "Текст страницы целиком.",
      images: [image],
      includeImages: false,
    }),
    history: buildMessages({
      history: [
        { role: "user", text: "первый" },
        { role: "assistant", text: "ответ" },
      ],
      prompt: "второй",
    }),
    systemPromptWithoutPage: buildSystemPrompt({}),
    payloadWithoutPage: buildContextPayload({
      pageContext,
      sendPage: false,
      sendImages: true,
      images: [image],
    }),
    payloadTextOnly: buildContextPayload({
      pageContext,
      sendPage: true,
      sendImages: false,
      images: [image],
    }),
    payloadWithImages: buildContextPayload({
      pageContext,
      sendPage: true,
      sendImages: true,
      images: [image],
    }),
    actions: parseActions(
      'Сделаю.\n```json\n{"actions":[{"type":"fill","target":"Email","value":"a@b.c"}]}\n```',
    ),
    actionsEmpty: parseActions("Ничего делать не буду."),
    searchQuery: parseSearchQuery('{"query":"погода"}'),
    searchQueryRaw: parseSearchQuery("погода"),
  };
}
