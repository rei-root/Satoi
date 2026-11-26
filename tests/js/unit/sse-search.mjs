/** Поток SSE и поисковый запрос: разбор событий, адрес, форма результатов. */

import { parseSseBlock, parseSseStream } from "../../../extension/src/sse.js";
import {
  buildSearchUrl,
  formatResults,
  normalizeResults,
  searchWeb,
} from "../../../extension/src/search.js";

/** Поток из готовых кусков. */
function streamOf(chunks) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

export async function run() {
  const events = [];
  for await (const event of parseSseStream(
    streamOf([
      'data: {"choices":[{"delta":{"content":"При"}}]}\n\n',
      ": комментарий\n\n",
      'event: done\ndata: [DONE]\n\n',
    ]),
  )) {
    events.push(event);
  }

  return {
    events,
    block: parseSseBlock('data: {"a":1}'),
    emptyBlock: parseSseBlock(""),
    commentBlock: parseSseBlock(": только комментарий"),
    searchUrl: buildSearchUrl({ backend: "duckduckgo", query: "погода" }),
    customSearchUrl: buildSearchUrl({
      backend: "custom",
      endpoint: "https://search.example/find",
      query: "погода",
    }),
    emptyQueryThrows: (() => {
      try {
        buildSearchUrl({ backend: "duckduckgo", query: "  " });
        return false;
      } catch {
        return true;
      }
    })(),
    duckduckgo: normalizeResults({
      Heading: "Погода",
      AbstractText: "Солнечно",
      AbstractURL: "https://example.com/weather",
      RelatedTopics: [{ Text: "Ветер", FirstURL: "https://example.com/wind" }],
    }),
    custom: normalizeResults({
      results: [{ title: "Заголовок", url: "https://example.com", content: "Текст" }],
    }),
    formatted: formatResults([
      { title: "Заголовок", url: "https://example.com", snippet: "Текст" },
    ]),
    customSearch: await customSearch(),
  };
}

/** Поиск через свой сервис: адрес и ключ уходят в запрос по адресу. */
async function customSearch() {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          results: [{ title: "Заголовок", url: "https://example.com", content: "Текст" }],
        });
      },
      async json() {
        return {
          results: [{ title: "Заголовок", url: "https://example.com", content: "Текст" }],
        };
      },
    };
  };
  const results = await searchWeb("погода", {
    backend: "custom",
    endpoint: "https://search.example/find",
    apiKey: "search-secret",
    fetchImpl,
  });
  return { calls, results };
}
