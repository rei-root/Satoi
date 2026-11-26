/**
 * Разбор потока Server-Sent Events.
 *
 * Провайдеры отдают ответ по кускам в формате SSE. Разбор вынесен отдельно,
 * чтобы и OpenAI-совместимый, и Anthropic-протокол читали поток одинаково.
 */

/**
 * Разобрать один блок SSE.
 * Возвращает `{event, data}` либо `null`, если блок пустой (обычный комментарий).
 */
export function parseSseBlock(block) {
  const text = String(block ?? "").replace(/\r\n/g, "\n");
  if (!text.trim()) {
    return null;
  }
  let event = "";
  const data = [];
  for (const line of text.split("\n")) {
    if (!line || line.startsWith(":")) {
      continue;
    }
    const separator = line.indexOf(":");
    const field = separator === -1 ? line : line.slice(0, separator);
    let value = separator === -1 ? "" : line.slice(separator + 1);
    if (value.startsWith(" ")) {
      value = value.slice(1);
    }
    if (field === "event") {
      event = value;
    } else if (field === "data") {
      data.push(value);
    }
  }
  const payload = data.join("\n");
  if (!payload && !event) {
    return null;
  }
  return { event, data: payload };
}

/**
 * Разбирать поток событиями.
 * `stream` — `ReadableStream` с байтами; на выходе `{event, data}`.
 */
export async function* parseSseStream(stream) {
  if (!stream || typeof stream.getReader !== "function") {
    return;
  }
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const parsed = parseSseBlock(block);
        if (parsed) {
          yield parsed;
        }
        boundary = buffer.indexOf("\n\n");
      }
    }
    const tail = parseSseBlock(buffer);
    if (tail) {
      yield tail;
    }
  } finally {
    reader.releaseLock?.();
  }
}
