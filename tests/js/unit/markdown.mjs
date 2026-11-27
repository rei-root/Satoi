/** Разбор разметки: дерево блоков и инлайновые куски. */

import { parseInline, parseMarkdown } from "../../../extension/src/markdown.js";

const SOURCE = [
  "Ответ: **вычеркиваем**",
  "",
  "1. **Первый пункт** — текст",
  "2. Второй пункт",
  "",
  "- маркер",
  "",
  "### Заголовок",
  "",
  "> цитата",
  "",
  "---",
  "",
  "```js",
  "const a = 1;",
  "```",
].join("\n");

const TABLE = [
  "| Колонка | Отношение |",
  "| --- | :---: |",
  "| соль | гидролиз |",
  "| NaNO₃ | соль |",
].join("\n");

export function run() {
  const blocks = parseMarkdown(SOURCE);
  return {
    types: blocks.map((block) => block.type),
    heading: blocks.find((block) => block.type === "heading"),
    list: blocks.find((block) => block.type === "list"),
    code: blocks.find((block) => block.type === "code"),
    quote: blocks.find((block) => block.type === "quote"),
    ruleCount: blocks.filter((block) => block.type === "rule").length,
    table: parseMarkdown(TABLE).find((block) => block.type === "table"),
    inline: parseInline("**жирный** и *курсив* и `код` и [ссылка](https://example.com)"),
    inlinePlain: parseInline("обычный текст"),
    inlineEscape: parseInline("a_b_c не курсив"),
  };
}
