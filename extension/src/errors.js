/**
 * Ошибки разговора и их объяснение для пользователя.
 *
 * Технический код ответа пользователю ничего не говорит. Расширение
 * переводит известные случаи на человеческий язык: ключ не принят, адрес не
 * найден, сервис перегружен, нет связи. Неизвестная ошибка — общая формулировка
 * без кодов.
 */

/** Ошибка разговора: код ответа и kind для объяснения. */
export class ChatError extends Error {
  constructor(message, { status = 0, kind = "unknown" } = {}) {
    super(message);
    this.name = "ChatError";
    this.status = Number(status) || 0;
    this.kind = kind;
  }
}

/**
 * Объяснение ошибки для пользователя.
 * Возвращает ключи строк локализации: текст подставляет панель.
 *
 * `hasImages` — к запросу ли были приложены картинки. Если да, то отказ
 * почти наверняка про них: об этом и говорим, а не «запрос не завершился».
 */
export function explainError(error, { hasImages = false } = {}) {
  const status = Number(error?.status ?? 0);
  const kind = String(error?.kind ?? "");
  const message = String(error?.message ?? "");

  if (status === 401 || status === 403) {
    return { titleKey: "errorStopped", detailKey: "errorKeyRejected" };
  }
  if (status === 404) {
    return { titleKey: "errorStopped", detailKey: "errorKeyNotFound" };
  }
  if (status === 413) {
    return { titleKey: "errorStopped", detailKey: "errorKeyPayload" };
  }
  if (status === 429) {
    return { titleKey: "errorStopped", detailKey: "errorKeyRateLimit" };
  }
  if (status >= 500) {
    return { titleKey: "errorStopped", detailKey: "errorKeyProvider" };
  }
  if (hasImages && (status === 400 || status === 422)) {
    return { titleKey: "errorStopped", detailKey: "errorKeyImages" };
  }
  if (status === 400 && /image|picture|изображен/i.test(message)) {
    return { titleKey: "errorStopped", detailKey: "errorKeyUnsupported" };
  }
  if (kind === "network") {
    return { titleKey: "errorStopped", detailKey: "errorKeyNetwork" };
  }
  if (kind === "empty") {
    return { titleKey: "errorStopped", detailKey: "errorKeyEmpty" };
  }
  return { titleKey: "errorStopped", detailKey: "errorKeyGeneric" };
}
