/**
 * Содержимое страницы: текст целиком и картинки.
 *
 * Страница-образец длиннее экрана: последний абзац находится ниже того, что
 * видно пользователю, и текст всё равно должен попасть в контекст.
 */

import { JSDOM } from "jsdom";

import {
  applyFieldActions,
  collectFields,
  collectPageContext,
} from "../../../extension/src/page.js";

const PAGE = `<!DOCTYPE html>
<html>
  <head><title>Документ</title></head>
  <body>
    <nav><a href="/home">Главная</a></nav>
    <article>
      <h1>Заголовок</h1>
      <p>Первый абзац.</p>
    </article>
    <div style="height: 5000px"></div>
    <footer><p>Последний абзац ниже видимой части.</p></footer>
    <form>
      <label for="email">Email</label>
      <input id="email" name="email" type="email" />
      <button type="submit">Отправить</button>
    </form>
    <img src="https://example.com/one.png" alt="Первая" />
    <img src="https://example.com/two.png" alt="Вторая" />
    <script>var secret = "не должен попасть в текст";</script>
    <style>.hidden { display: none }</style>
    <p class="hidden">Скрытый абзац</p>
  </body>
</html>`;

export function run() {
  const dom = new JSDOM(PAGE, { url: "https://example.com/doc" });
  const { document } = dom.window;
  const context = collectPageContext(document);
  const fields = collectFields(document);

  const applied = applyFieldActions(
    [
      { selector: "#email", type: "fill", value: "user@example.com" },
      { selector: "button", type: "click" },
    ],
    document,
  );

  return {
    title: context.title,
    url: context.url,
    text: context.text,
    images: context.images,
    hasFirstParagraph: context.text.includes("Первый абзац."),
    hasLastParagraph: context.text.includes("Последний абзац ниже видимой части."),
    hasScript: context.text.includes("var secret"),
    hasHidden: context.text.includes("Скрытый абзац"),
    hasNav: context.text.includes("Главная"),
    fields: fields.map((field) => ({ id: field.id, selector: field.selector, label: field.label, tag: field.tag })),
    filledValue: document.getElementById("email").value,
    applied,
  };
}
