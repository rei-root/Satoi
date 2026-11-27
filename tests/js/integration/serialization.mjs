/**
 * Функции, выполняемые в странице, браузер сериализует: при вызове через
 * `scripting.executeScript` функция уходит в страницу как текст. Всё, что она
 * вызывает, должно быть внутри неё самой — иначе в странице будет
 * ReferenceError, а в тестах на jsdom ничего не сломается: там область
 * видимости модуля цела.
 *
 * Этот файл собирает функции отдельно — ровно так, как это делает браузер, —
 * и проверяет, что они работают.
 */

import { JSDOM } from "jsdom";

import * as page from "../../../extension/src/page.js";

/** Собрать функцию отдельно, как это делает браузер. */
function standalone(fn) {
  return new Function(`"use strict"; return (${fn.toString()});`)();
}

export function run() {
  const dom = new JSDOM(
    "<!DOCTYPE html><body><p>Вопрос</p><input id='answer' name='answer' /></body>",
  );
  const { window } = dom.window;
  const { document } = window;

  const calls = {
    collectPageContext: [document],
    collectFields: [document],
    applyFieldActions: [[{ selector: "#answer", type: "fill", value: "Да" }], document],
    startRegionPicker: [document],
    readRegion: [document],
    clearRegion: [document],
  };

  const results = {};
  for (const [name, args] of Object.entries(calls)) {
    const compiled = standalone(page[name]);
    let error = null;
    try {
      compiled(...args);
    } catch (thrown) {
      error = String(thrown?.message ?? thrown);
    }
    results[name] = { error };
  }

  // Выбор региона собранными функциями должен довестись до конца.
  const picker = standalone(page.startRegionPicker);
  picker(document);
  const read = standalone(page.readRegion);
  const before = read(document);
  const target = document.querySelector("p");
  for (const type of ["mousedown", "mousemove", "mouseup"]) {
    target.dispatchEvent(
      new window.MouseEvent(type, {
        clientX: type === "mousedown" ? 10 : 120,
        clientY: type === "mousedown" ? 10 : 90,
        button: 0,
        bubbles: true,
      }),
    );
  }
  const after = read(document);

  return { results, before, after };
}
