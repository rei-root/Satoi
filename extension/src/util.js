/** Разобрать JSON, не бросая: обрывок потока — обычное дело. */
export function parseJsonSafe(text, fallback = null) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

/** Обрезать текст до `limit` символов, помечая обрезку многоточием. */
export function truncate(text, limit) {
  const value = String(text ?? "");
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, Math.max(0, limit - 1))}…`;
}
