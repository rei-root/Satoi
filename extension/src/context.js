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

/**
 * Скачать изображение и представить его как data URI.
 * Модели принимают картинки именно в таком виде, а не как адрес.
 */
export async function loadImageDataUri(src, fetchImpl) {
  if (typeof src !== "string" || !src) {
    return null;
  }
  if (src.startsWith("data:")) {
    const match = /^data:([^;,]+);base64,(.*)$/s.exec(src);
    return match ? { mediaType: match[1], data: match[2] } : null;
  }
  let response;
  try {
    response = await fetchImpl(src);
  } catch {
    return null;
  }
  if (!response || !response.ok) {
    return null;
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (!buffer.length) {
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
 * Не удалось скачать — пропускаем: лучше меньше картинок, чем сломанная.
 */
export async function loadImageDataUris(images, fetchImpl, { limit = 4 } = {}) {
  const out = [];
  for (const image of images ?? []) {
    if (out.length >= limit) {
      break;
    }
    const loaded = await loadImageDataUri(image?.src, fetchImpl);
    if (loaded) {
      out.push({ ...loaded, alt: image?.alt ?? "" });
    }
  }
  return out;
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
