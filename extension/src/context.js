/**
 * Контекст страницы для модели: текст и картинки.
 *
 * Текст страницы уходит только когда пользователь разрешил передачу страницы,
 * картинки — только когда разрешил и их. Правило проверяется в одном месте:
 * `buildContextPayload`.
 */

import { truncate } from "./util.js";

/** Сколько текста страницы уходит в запрос. */
export const PAGE_TEXT_LIMIT = 12000;

/** Сколько картинок уходит в запрос. */
export const IMAGE_LIMIT = 4;

/** Сколько ждём загрузку одной картинки, миллисекунды. */
export const IMAGE_FETCH_TIMEOUT_MS = 8000;

/** Больше этого картинка не отправляется: запрос станет слишком тяжёлым. */
export const IMAGE_MAX_BYTES = 4 * 1024 * 1024;

/**
 * Скачать изображение и представить его как data URI.
 *
 * Загрузка ограничена по времени и по размеру: недоступная или тяжёлая
 * картинка не должна превращаться в тишину — она просто не отправляется,
 * а пользователь узнаёт об этом из списка действий.
 */
export async function loadImageDataUri(
  src,
  fetchImpl,
  { timeoutMs = IMAGE_FETCH_TIMEOUT_MS, maxBytes = IMAGE_MAX_BYTES } = {},
) {
  if (typeof src !== "string" || !src) {
    return null;
  }
  if (src.startsWith("data:")) {
    const match = /^data:([^;,]+);base64,(.*)$/s.exec(src);
    return match ? { mediaType: match[1], data: match[2] } : null;
  }
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  let response;
  try {
    response = await fetchImpl(src, controller ? { signal: controller.signal } : {});
  } catch {
    return null;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
  if (!response || !response.ok) {
    return null;
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (!buffer.length || buffer.length > maxBytes) {
    return null;
  }
  let binary = "";
  for (const byte of buffer) {
    binary += String.fromCharCode(byte);
  }
  const mediaType =
    response.headers?.get?.("content-type")?.split(";")[0]?.trim() || "image/png";
  return { mediaType: mediaType || "image/png", data: btoa(binary) };
}

/**
 * Скачать картинки страницы для запроса.
 *
 * Возвращает загруженные картинки и список пропущенных с причиной: о
 * пропуске пользователю нужно сказать, иначе он решит, что картинки не было.
 */
export async function loadImageDataUris(
  images,
  fetchImpl,
  { limit = IMAGE_LIMIT, timeoutMs = IMAGE_FETCH_TIMEOUT_MS, maxBytes = IMAGE_MAX_BYTES } = {},
) {
  const loaded = [];
  const skipped = [];
  for (const image of images ?? []) {
    if (loaded.length >= limit) {
      skipped.push({ src: image?.src ?? "", reason: "limit" });
      continue;
    }
    const data = await loadImageDataUri(image?.src, fetchImpl, { timeoutMs, maxBytes });
    if (data) {
      loaded.push({ ...data, alt: image?.alt ?? "" });
    } else {
      skipped.push({ src: image?.src ?? "", reason: "unavailable" });
    }
  }
  return { images: loaded, skipped };
}

/**
 * Собрать то, что уходит в запрос: текст страницы и, если разрешено, картинки.
 * Без разрешения на страницу текст пустой — в запрос не попадает ничего.
 */
export function buildContextPayload({ pageContext, sendPage, sendImages, images = [] }) {
  if (!sendPage) {
    return { title: "", url: "", text: "", images: [] };
  }
  return {
    title: String(pageContext?.title ?? ""),
    url: String(pageContext?.url ?? ""),
    text: truncate(String(pageContext?.text ?? ""), PAGE_TEXT_LIMIT),
    images: sendImages ? images : [],
  };
}
