/**
 * Поиск в интернете для инструмента ассистента.
 *
 * Адрес поиска задаёт пользователь (настройка «сервис поиска»), поэтому
 * расширение ходит только туда, куда указано. По умолчанию — DuckDuckGo
 * Instant Answer: ключ не нужен.
 */

import { parseJsonSafe } from "./util.js";

/** Поддерживаемые источники поиска. */
export const SEARCH_BACKENDS = ["duckduckgo", "custom"];

/** Источник по умолчанию. */
export const DEFAULT_SEARCH_BACKEND = "duckduckgo";

/**
 * Адрес поискового запроса.
 * Для своего источника пользователь даёт адрес, к которому добавляется
 * параметр `q`.
 */
export function buildSearchUrl({ backend, endpoint, query }) {
  const text = String(query ?? "").trim();
  if (!text) {
    throw new Error("пустой поисковый запрос");
  }
  if (backend === "custom") {
    const base = String(endpoint ?? "").trim();
    if (!base) {
      throw new Error("адрес сервиса поиска не задан");
    }
    const url = new URL(base);
    url.searchParams.set("q", text);
    return url.toString();
  }
  const url = new URL("https://api.duckduckgo.com/");
  url.searchParams.set("q", text);
  url.searchParams.set("format", "json");
  url.searchParams.set("no_html", "1");
  url.searchParams.set("skip_disambig", "1");
  return url.toString();
}

/**
 * Привести ответ поиска к общему виду: список `{title, url, snippet}`.
 * Понимает форму DuckDuckGo и форму своего источника (`results`).
 */
export function normalizeResults(payload) {
  const data = payload && typeof payload === "object" ? payload : {};
  const out = [];

  const push = (title, url, snippet) => {
    const link = String(url ?? "").trim();
    const head = String(title ?? "").trim();
    const body = String(snippet ?? "").trim();
    if (!link && !head && !body) {
      return;
    }
    out.push({ title: head || link, url: link, snippet: body });
  };

  if (Array.isArray(data.results)) {
    for (const item of data.results) {
      push(item?.title, item?.url, item?.content ?? item?.snippet);
    }
    return out;
  }
  if (Array.isArray(data.web_results?.results)) {
    for (const item of data.web_results.results) {
      push(item?.title, item?.url, item?.content ?? item?.snippet);
    }
    return out;
  }

  if (data.AbstractText || data.AbstractURL) {
    push(data.Heading || data.AbstractSource, data.AbstractURL, data.AbstractText);
  }
  if (Array.isArray(data.RelatedTopics)) {
    for (const item of data.RelatedTopics) {
      if (Array.isArray(item.Topics)) {
        for (const topic of item.Topics) {
          push(topic.Text, topic.FirstURL, topic.Text);
        }
      } else {
        push(item.Text, item.FirstURL, item.Text);
      }
    }
  }
  if (Array.isArray(data.Results)) {
    for (const item of data.Results) {
      push(item.Text, item.FirstURL, item.Text);
    }
  }
  return out;
}

/**
 * Выполнить поиск и вернуть результаты.
 * Ошибка сети — исключение: вызывающий покажет её в строке состояния.
 * `apiKey` — ключ своего сервиса поиска, если он его требует.
 */
export async function searchWeb(query, { backend, endpoint, apiKey, fetchImpl, signal }) {
  const url = buildSearchUrl({ backend, endpoint, query });
  const headers = { Accept: "application/json" };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const response = await fetchImpl(url, {
    method: "GET",
    headers,
    signal,
  });
  if (!response || !response.ok) {
    throw new Error(`поиск не удался: HTTP ${response ? response.status : "?"}`);
  }
  const body = await response.text();
  return normalizeResults(parseJsonSafe(body, {}));
}

/** Текстовый вид результатов — то, что уходит модели. */
export function formatResults(results) {
  const list = Array.isArray(results) ? results : [];
  if (!list.length) {
    return "";
  }
  return list
    .map((item, index) => {
      const title = item.title || item.url || "result";
      const snippet = item.snippet ? ` — ${item.snippet}` : "";
      return `${index + 1}. ${title}${item.url ? ` <${item.url}>` : ""}${snippet}`;
    })
    .join("\n");
}
