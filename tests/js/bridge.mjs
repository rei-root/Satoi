/**
 * Мост между pytest и кодом расширения.
 *
 * Python-тесты не могут вызвать функцию ES-модуля напрямую, поэтому тесты
 * гоняют node: мост читает из stdin JSON `{module, fn, args}`, импортирует
 * модуль, вызывает функцию и печатает результат в stdout.
 *
 * Модуль — путь относительно корня репозитория. Функция — имя экспорта.
 * Результат должен быть JSON-сериализуемым: мост возвращает ровно то, что
 * вернула функция.
 *
 * Запуск: `node tests/js/bridge.mjs` с JSON на stdin.
 */

import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));

/** Прочитать stdin целиком. */
async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Импортировать модуль по пути относительно корня репозитория. */
async function importModule(relative) {
  const absolute = path.resolve(ROOT, relative);
  const specifier = pathToFileURL(absolute).href;
  return import(specifier);
}

/** Значение, пригодное для JSON: undefined и функции становятся null. */
function jsonSafe(value) {
  if (value === undefined) {
    return null;
  }
  if (typeof value === "function") {
    return null;
  }
  return JSON.parse(JSON.stringify(value));
}

async function main() {
  const raw = await readStdin();
  if (!raw.trim()) {
    process.stdout.write(JSON.stringify({ ok: false, error: "пустой запрос" }));
    process.exitCode = 2;
    return;
  }
  let request;
  try {
    request = JSON.parse(raw);
  } catch (error) {
    process.stdout.write(
      JSON.stringify({ ok: false, error: `запрос не разобран: ${error.message}` }),
    );
    process.exitCode = 2;
    return;
  }
  try {
    const module = await importModule(request.module);
    const fn = module[request.fn];
    if (typeof fn !== "function") {
      throw new Error(
        `в модуле ${request.module} нет экспорта ${request.fn}`,
      );
    }
    const args = Array.isArray(request.args) ? request.args : [];
    const result = await fn(...args);
    process.stdout.write(JSON.stringify({ ok: true, result: jsonSafe(result) }));
  } catch (error) {
    process.stdout.write(
      JSON.stringify({ ok: false, error: error?.stack ?? String(error) }),
    );
    process.exitCode = 1;
  }
}

await main();
