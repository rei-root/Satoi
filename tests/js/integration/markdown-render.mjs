/** Отрисовка разметки в DOM: из ответа модели получаются элементы. */

import { JSDOM } from "jsdom";

import { renderMarkdown } from "../../../extension/src/markdown.js";

export function run() {
  const dom = new JSDOM("<!DOCTYPE html><body></body>");
  const { document } = dom.window;
  const host = document.createElement("div");
  host.appendChild(
    renderMarkdown(
      document,
      [
        "Ответ: **жирный**",
        "",
        "1. пункт",
        "",
        "- маркер",
        "",
        "### Заголовок",
        "",
        "> цитата",
        "",
        "```js",
        "const a = 1;",
        "```",
        "",
        "текст с `кодом` и [ссылкой](https://example.com)",
        "",
        "| Колонка | Отношение |",
        "| --- | :---: |",
        "| соль | гидролиз |",
        "| NaNO₃ | соль |",
      ].join("\n"),
    ),
  );
  return {
    strongs: [...host.querySelectorAll("strong")].map((node) => node.textContent),
    ordered: host.querySelectorAll("ol li").length,
    bullets: host.querySelectorAll("ul li").length,
    heading: host.querySelector("h3")?.textContent,
    quote: host.querySelector("blockquote")?.textContent,
    code: host.querySelector("code")?.textContent,
    pre: host.querySelector("pre code")?.textContent,
    link: host.querySelector("a")?.getAttribute("href"),
    linkTarget: host.querySelector("a")?.getAttribute("rel"),
    rawHtml: host.innerHTML.includes("**"),
    headers: [...host.querySelectorAll("th")].map((node) => node.textContent),
    cells: [...host.querySelectorAll("td")].map((node) => node.textContent),
    centered: host.querySelectorAll("tbody tr")[0]?.children[1]?.style.textAlign,
    rawPipes: host.querySelector("table")?.textContent.includes("|"),
  };
}
