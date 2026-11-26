/**
 * Картинки страницы: недоступная или слишком тяжёлая картинка не должна
 * превращаться в тишину — она просто не отправляется, и о пропуске известно.
 */

import { loadImageDataUris } from "../../../extension/src/context.js";

/** Ответ с картинкой. */
function imageResponse(bytes) {
  const buffer = new Uint8Array(bytes);
  return {
    ok: true,
    status: 200,
    headers: { get: () => "image/png" },
    async arrayBuffer() {
      return buffer.buffer;
    },
    async text() {
      return "";
    },
    async json() {
      return {};
    },
  };
}

export async function run() {
  const fetchImpl = async (url, init) => {
    if (url.includes("missing")) {
      return { ok: false, status: 404, headers: { get: () => null } };
    }
    if (url.includes("slow")) {
      await new Promise((resolve) => setTimeout(resolve, 60));
      if (init?.signal?.aborted) {
        throw new Error("прервано по таймауту");
      }
      return imageResponse([1, 2, 3]);
    }
    if (url.includes("big")) {
      return imageResponse(new Array(64).fill(7));
    }
    return imageResponse([1, 2, 3]);
  };

  const loaded = await loadImageDataUris(
    [
      { src: "https://example.com/ok.png", alt: "Ок" },
      { src: "https://example.com/missing.png", alt: "Нет" },
      { src: "https://example.com/slow.png", alt: "Долго" },
      { src: "https://example.com/big.png", alt: "Большая" },
    ],
    fetchImpl,
    { timeoutMs: 20, maxBytes: 32 },
  );

  const limited = await loadImageDataUris(
    [
      { src: "https://example.com/one.png" },
      { src: "https://example.com/two.png" },
    ],
    fetchImpl,
    { limit: 1 },
  );

  return {
    loaded: loaded.images.length,
    loadedAlt: loaded.images[0]?.alt ?? "",
    mediaType: loaded.images[0]?.mediaType ?? "",
    skipped: loaded.skipped.map((item) => item.reason),
    limitedLoaded: limited.images.length,
    limitedSkipped: limited.skipped.map((item) => item.reason),
  };
}
