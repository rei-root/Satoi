/**
 * Разметка ответов ассистента.
 *
 * Модель отвечает разметкой (Markdown), а пользователь должен видеть
 * оформленный текст: заголовки, списки, жирный, код, ссылки.
 *
 * Разбор и отрисовка разделены: разбор возвращает дерево (его и проверяют
 * обычные тесты), отрисовка превращает дерево в элементы DOM. Разметка
 * собирается из узлов, а не из строки HTML: текст ответа — это данные, и
 * вставлять его как разметку нельзя.
 */

const HEADING = /^(#{1,6})\s+(.*)$/;
const FENCE = /^\s*```(\w*)\s*$/;
const RULE = /^\s*([-*_])\1{2,}\s*$/;
const QUOTE = /^\s*>\s?(.*)$/;
const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;

/** Разделить строку таблицы на ячейки. */
function splitRow(line) {
  const trimmed = String(line ?? "")
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

/** Строка-разделитель таблицы: `| --- | :---: |`. */
function isDelimiterRow(line) {
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{1,}:?$/.test(cell));
}

/** Выравнивание колонки по разделителю. */
function alignmentOf(cell) {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  if (left && right) {
    return "center";
  }
  if (right) {
    return "right";
  }
  if (left) {
    return "left";
  }
  return null;
}

/** Инлайновые конструкции: порядок важен — жирный раньше курсива. */
const INLINE = new RegExp(
  [
    "(`[^`]+`)",
    "(\\*\\*[^*]+\\*\\*)",
    "(__[^_]+__)",
    "(~~[^~]+~~)",
    "(\\*[^*\\n]+\\*)",
    "(?<![A-Za-z0-9_])_[^_\\n]+_(?![A-Za-z0-9_])",
    "(!?\\[[^\\]]*\\]\\([^)\\s]+\\))",
    "(\\n)",
  ].join("|"),
  "g",
);

/** Разбирает текст на блоки. */
export function parseMarkdown(source) {
  const lines = String(source ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    const fence = FENCE.exec(line);
    if (fence) {
      const buffer = [];
      index += 1;
      while (index < lines.length && !FENCE.test(lines[index])) {
        buffer.push(lines[index]);
        index += 1;
      }
      index += 1;
      blocks.push({ type: "code", language: fence[1] ?? "", text: buffer.join("\n") });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2].trim() });
      index += 1;
      continue;
    }

    // Таблица: строка заголовка, строка разделителя и строки тела.
    if (
      line.includes("|") &&
      index + 1 < lines.length &&
      isDelimiterRow(lines[index + 1])
    ) {
      const header = splitRow(line);
      const alignments = splitRow(lines[index + 1]).map(alignmentOf);
      index += 2;
      const rows = [];
      while (
        index < lines.length &&
        lines[index].trim() !== "" &&
        lines[index].includes("|")
      ) {
        rows.push(splitRow(lines[index]));
        index += 1;
      }
      blocks.push({ type: "table", header, alignments, rows });
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: "rule" });
      index += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      const buffer = [];
      while (index < lines.length && QUOTE.test(lines[index])) {
        buffer.push(lines[index].replace(QUOTE, "$1"));
        index += 1;
      }
      blocks.push({ type: "quote", blocks: parseMarkdown(buffer.join("\n")) });
      continue;
    }

    if (BULLET.test(line) || NUMBERED.test(line)) {
      const ordered = !BULLET.test(line);
      const items = [];
      while (index < lines.length) {
        const current = lines[index];
        const bullet = BULLET.exec(current);
        const numbered = NUMBERED.exec(current);
        if (ordered ? !numbered : !bullet) {
          break;
        }
        items.push((ordered ? numbered[2] : bullet[1]).trim());
        index += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const buffer = [];
    while (
      index < lines.length &&
      lines[index].trim() !== "" &&
      !HEADING.test(lines[index]) &&
      !FENCE.test(lines[index]) &&
      !RULE.test(lines[index]) &&
      !QUOTE.test(lines[index]) &&
      !BULLET.test(lines[index]) &&
      !NUMBERED.test(lines[index])
    ) {
      buffer.push(lines[index]);
      index += 1;
    }
    if (!buffer.length) {
      index += 1;
      continue;
    }
    blocks.push({ type: "paragraph", text: buffer.join("\n") });
  }
  return blocks;
}

/** Разбирает текст на инлайновые куски. */
export function parseInline(text) {
  const source = String(text ?? "");
  const tokens = [];
  let last = 0;
  let match = INLINE.exec(source);
  while (match !== null) {
    if (match.index > last) {
      tokens.push({ type: "text", value: source.slice(last, match.index) });
    }
    tokens.push(inlineToken(match[0]));
    last = match.index + match[0].length;
    match = INLINE.exec(source);
  }
  INLINE.lastIndex = 0;
  if (last < source.length) {
    tokens.push({ type: "text", value: source.slice(last) });
  }
  return tokens;
}

/** Токен по найденному куску. */
function inlineToken(token) {
  if (token === "\n") {
    return { type: "break" };
  }
  if (token.startsWith("`")) {
    return { type: "code", value: token.slice(1, -1) };
  }
  if (token.startsWith("**") || token.startsWith("__")) {
    return { type: "strong", value: token.slice(2, -2) };
  }
  if (token.startsWith("~~")) {
    return { type: "del", value: token.slice(2, -2) };
  }
  if (token.startsWith("*") || token.startsWith("_")) {
    return { type: "em", value: token.slice(1, -1) };
  }
  const link = /^(!?)\[([^\]]*)\]\(([^)\s]+)\)$/.exec(token);
  if (!link) {
    return { type: "text", value: token };
  }
  return {
    type: link[1] ? "image" : "link",
    label: link[2],
    href: link[3],
  };
}

/** Безопасный адрес: наружу открываем только http(s) и mailto. */
export function isSafeHref(href) {
  return /^(https?:|mailto:)/i.test(String(href ?? ""));
}

/** Добавить инлайновые куски в узел. */
function renderInline(document, parent, text) {
  for (const token of parseInline(text)) {
    if (token.type === "text") {
      parent.appendChild(document.createTextNode(token.value));
      continue;
    }
    if (token.type === "break") {
      parent.appendChild(document.createElement("br"));
      continue;
    }
    if (token.type === "code") {
      const code = document.createElement("code");
      code.textContent = token.value;
      parent.appendChild(code);
      continue;
    }
    if (token.type === "strong") {
      const strong = document.createElement("strong");
      strong.textContent = token.value;
      parent.appendChild(strong);
      continue;
    }
    if (token.type === "em") {
      const em = document.createElement("em");
      em.textContent = token.value;
      parent.appendChild(em);
      continue;
    }
    if (token.type === "del") {
      const del = document.createElement("del");
      del.textContent = token.value;
      parent.appendChild(del);
      continue;
    }
    if (token.type === "image") {
      const image = document.createElement("img");
      image.setAttribute("src", token.href);
      image.setAttribute("alt", token.label);
      image.setAttribute("loading", "lazy");
      parent.appendChild(image);
      continue;
    }
    if (isSafeHref(token.href)) {
      const link = document.createElement("a");
      link.setAttribute("href", token.href);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
      link.textContent = token.label;
      parent.appendChild(link);
      continue;
    }
    parent.appendChild(document.createTextNode(token.label));
  }
}

/** Превратить дерево блоков в элементы. */
function renderBlocks(document, parent, blocks) {
  for (const block of blocks) {
    if (block.type === "paragraph") {
      const paragraph = document.createElement("p");
      renderInline(document, paragraph, block.text);
      parent.appendChild(paragraph);
      continue;
    }
    if (block.type === "heading") {
      const heading = document.createElement(`h${Math.min(block.level, 6)}`);
      renderInline(document, heading, block.text);
      parent.appendChild(heading);
      continue;
    }
    if (block.type === "code") {
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      if (block.language) {
        code.classList.add(`language-${block.language}`);
      }
      code.textContent = block.text;
      pre.appendChild(code);
      parent.appendChild(pre);
      continue;
    }
    if (block.type === "list") {
      const list = document.createElement(block.ordered ? "ol" : "ul");
      for (const item of block.items) {
        const entry = document.createElement("li");
        renderInline(document, entry, item);
        list.appendChild(entry);
      }
      parent.appendChild(list);
      continue;
    }
    if (block.type === "quote") {
      const quote = document.createElement("blockquote");
      renderBlocks(document, quote, block.blocks);
      parent.appendChild(quote);
      continue;
    }
    if (block.type === "rule") {
      parent.appendChild(document.createElement("hr"));
      continue;
    }
    if (block.type === "table") {
      const scroll = document.createElement("div");
      scroll.className = "table-scroll";
      const table = document.createElement("table");
      const head = document.createElement("thead");
      const headRow = document.createElement("tr");
      block.header.forEach((cell, index) => {
        const cellNode = document.createElement("th");
        renderInline(document, cellNode, cell);
        applyAlignment(cellNode, block.alignments[index]);
        headRow.appendChild(cellNode);
      });
      head.appendChild(headRow);
      table.appendChild(head);
      const body = document.createElement("tbody");
      for (const row of block.rows) {
        const rowNode = document.createElement("tr");
        row.forEach((cell, index) => {
          const cellNode = document.createElement("td");
          renderInline(document, cellNode, cell);
          applyAlignment(cellNode, block.alignments[index]);
          rowNode.appendChild(cellNode);
        });
        body.appendChild(rowNode);
      }
      table.appendChild(body);
      scroll.appendChild(table);
      parent.appendChild(scroll);
    }
  }
}

/** Выравнивание ячейки таблицы. */
function applyAlignment(node, alignment) {
  if (alignment) {
    node.style.textAlign = alignment;
  }
}

/**
 * Отрисовать разметку в узлы документа.
 * Возвращает фрагмент: его можно вставить в элемент целиком.
 */
export function renderMarkdown(document, source) {
  const fragment = document.createDocumentFragment();
  renderBlocks(document, fragment, parseMarkdown(source));
  return fragment;
}
