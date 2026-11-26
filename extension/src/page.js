/**
 * Операции на странице: чтение содержимого, сбор полей, заполнение, выбор региона.
 *
 * ВАЖНОЕ ОГРАНИЧЕНИЕ: эти функции вызываются в чужой странице через
 * `browser.scripting.executeScript({func, args})`. Такая функция сериализуется
 * вместе со своим телом, поэтому каждая из них обязана быть самодостаточной:
 * никаких обращений к переменным модуля и к импортам. Всё нужное живёт
 * внутри тела функции. Нарушение этого правила выглядит как «ReferenceError:
 * X is not defined» в чужой вкладке, поэтому оно легко проверяется тестами:
 * функции принимают документ параметром и вызываются с тестовым DOM.
 *
 * Второе правило того же механизма: `args` подставляются в позиции, поэтому
 * документ — всегда ПОСЛЕДНИЙ параметр. Иначе переданный аргумент попал бы
 * в документ, а документ — в значение.
 *
 * Текст страницы берётся из DOM, а не из `innerText` и не по геометрии:
 * `innerText` зависит от того, что попало в область видимости, и обрезал бы
 * страницу ниже края экрана. Читается всё дерево документа — ассистент
 * получает страницу целиком.
 */

/**
 * Собрать содержимое страницы: заголовок, адрес, полный текст, картинки.
 */
export function collectPageContext(doc = globalThis.document) {
  const skipTags = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEMPLATE",
    "SVG",
    "CANVAS",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "HEAD",
  ]);
  const blockTags = new Set([
    "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "BR", "DD", "DETAILS", "DIV",
    "DL", "DT", "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1",
    "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "LABEL", "LI", "MAIN",
    "NAV", "OL", "P", "PRE", "SECTION", "SUMMARY", "TABLE", "TBODY", "TD",
    "TFOOT", "TH", "THEAD", "TR", "UL",
  ]);

  /**
   * Скрыт ли элемент.
   *
   * Скрытое стилями содержимое текстом страницы не является. Вычисляемый
   * стиль смотрим у элемента на ходу: `display` не наследуется, поэтому
   * скрытый предок скрывает потомков только через пропуск ветки, а не через
   * проверку каждого узла. Страница при этом не меняется: скрытые ветки
   * пропускаются, а не удаляются.
   */
  function isHidden(element, view) {
    if (
      element.getAttribute("aria-hidden") === "true" ||
      element.hasAttribute("hidden")
    ) {
      return true;
    }
    const style = element.getAttribute("style") ?? "";
    if (
      /display\s*:\s*none/i.test(style) ||
      /visibility\s*:\s*hidden/i.test(style)
    ) {
      return true;
    }
    if (view?.getComputedStyle) {
      const computed = view.getComputedStyle(element);
      if (computed.display === "none" || computed.visibility === "hidden") {
        return true;
      }
    }
    return false;
  }

  function collectText(node, view) {
    let out = "";
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        out += child.nodeValue ?? "";
        continue;
      }
      if (child.nodeType !== 1) {
        continue;
      }
      if (skipTags.has(child.tagName)) {
        continue;
      }
      if (isHidden(child, view)) {
        continue;
      }
      const text = collectText(child, view);
      if (!text.trim()) {
        continue;
      }
      out += blockTags.has(child.tagName) ? `\n${text}\n` : text;
    }
    return out;
  }

  function normalizeText(text) {
    return String(text ?? "")
      .split("\n")
      .map((line) => line.replace(/[ \t ]+/g, " ").trim())
      .filter((line) => line.length > 0)
      .join("\n");
  }

  const root = doc?.body;
  const view = doc?.defaultView ?? globalThis;
  const text = root ? normalizeText(collectText(root, view)) : "";

  const images = [];
  for (const image of doc?.querySelectorAll?.("img") ?? []) {
    if (isHidden(image, view)) {
      continue;
    }
    const src = image.getAttribute("src") || image.getAttribute("data-src") || "";
    if (!src) {
      continue;
    }
    images.push({ src, alt: image.getAttribute("alt") || "" });
    if (images.length >= 8) {
      break;
    }
  }

  return {
    title: String(doc?.title ?? "").trim(),
    url: String(doc?.location?.href ?? ""),
    text,
    images,
  };
}

/**
 * Собрать поля и кнопки страницы с их положением в координатах страницы.
 * Положение нужно, чтобы решить, попадает ли поле в разрешённый регион.
 */
export function collectFields(doc = globalThis.document) {
  const actionable = "input, textarea, select, button, a[href], [contenteditable]";

  function escapeIdentifier(value) {
    return String(value).replace(/([^a-zA-Z0-9_-])/g, "\\$1");
  }

  function cssPath(element) {
    if (element.id) {
      return `#${escapeIdentifier(element.id)}`;
    }
    const parts = [];
    let node = element;
    while (node && node.nodeType === 1 && parts.length < 8) {
      let index = 1;
      let sibling = node.previousElementSibling;
      while (sibling) {
        index += 1;
        sibling = sibling.previousElementSibling;
      }
      parts.unshift(`${node.tagName.toLowerCase()}:nth-child(${index})`);
      const parent = node.parentElement;
      if (parent?.id) {
        parts.unshift(`#${escapeIdentifier(parent.id)}`);
        break;
      }
      node = parent;
    }
    return parts.join(" > ");
  }

  function labels(element) {
    const parts = [];
    // Подписи одного поля часто повторяются («email» в name и в id) —
    // повтор в названии поля виден пользователю и мешает узнать поле.
    const push = (value) => {
      const text = String(value ?? "").trim();
      if (!text) {
        return;
      }
      const key = text.toLowerCase();
      if (parts.some((item) => item.toLowerCase() === key)) {
        return;
      }
      parts.push(text);
    };
    const attribute = (name) => element.getAttribute?.(name) || "";
    push(attribute("aria-label"));
    const labelList = element.labels;
    if (labelList) {
      for (const label of labelList) {
        push(label.textContent || "");
      }
    }
    push(attribute("placeholder"));
    push(attribute("name"));
    push(attribute("id"));
    push(element.textContent || "");
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  const fields = [];
  const elements = [...(doc?.querySelectorAll?.(actionable) ?? [])];
  elements.forEach((element, index) => {
    const rect = element.getBoundingClientRect?.() ?? {
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    };
    const scrollX = doc?.defaultView?.scrollX ?? 0;
    const scrollY = doc?.defaultView?.scrollY ?? 0;
    fields.push({
      id: String(index),
      selector: cssPath(element),
      label: labels(element),
      tag: element.tagName.toLowerCase(),
      x: rect.left + rect.width / 2 + scrollX,
      y: rect.top + rect.height / 2 + scrollY,
    });
  });
  return fields;
}

/**
 * Выполнить действия над полями: заполнить значение или нажать.
 * План — список `{selector, type, value}`. Ответ — что сделано и что нет.
 */
export function applyFieldActions(plan = [], doc = globalThis.document) {
  function setValue(element, value) {
    const view = element.ownerDocument?.defaultView ?? globalThis;
    const proto =
      element.tagName === "TEXTAREA"
        ? view.HTMLTextAreaElement?.prototype
        : view.HTMLInputElement?.prototype;
    const descriptor = proto
      ? Object.getOwnPropertyDescriptor(proto, "value")
      : undefined;
    if (descriptor?.set) {
      descriptor.set.call(element, String(value ?? ""));
    } else {
      element.value = String(value ?? "");
    }
    element.dispatchEvent?.(new view.Event("input", { bubbles: true }));
    element.dispatchEvent?.(new view.Event("change", { bubbles: true }));
  }

  const applied = [];
  const rejected = [];
  for (const action of plan ?? []) {
    let element = null;
    try {
      element = doc.querySelector(action.selector);
    } catch {
      element = null;
    }
    if (!element) {
      rejected.push({ selector: action.selector, reason: "not_found" });
      continue;
    }
    if (action.type === "click") {
      element.click?.();
      applied.push({ selector: action.selector, type: "click" });
      continue;
    }
    if (action.type === "fill") {
      setValue(element, action.value);
      applied.push({ selector: action.selector, type: "fill" });
      continue;
    }
    rejected.push({ selector: action.selector, reason: "unknown_action" });
  }
  return { applied, rejected };
}

/**
 * Включить выбор региона: страница перехватывает следующий клик и запоминает
 * его как центр региона.
 */
export function startRegionPicker(radius = 400, doc = globalThis.document) {
  const view = doc?.defaultView ?? globalThis;
  const previous = doc?.getElementById?.("satoi-region-catcher");
  previous?.remove();

  const catcher = doc.createElement("div");
  catcher.id = "satoi-region-catcher";
  catcher.style.position = "fixed";
  catcher.style.inset = "0";
  catcher.style.zIndex = "2147483647";
  catcher.style.cursor = "crosshair";
  catcher.style.background = "rgba(80, 140, 255, 0.08)";
  doc.body.appendChild(catcher);

  catcher.addEventListener(
    "click",
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      const view = doc.defaultView ?? globalThis;
      const x = event.clientX + (view.scrollX ?? 0);
      const y = event.clientY + (view.scrollY ?? 0);
      const center = { x, y };
      catcher.remove();
      view.__satoiRegion = { ...center, radius: Number(radius) || 0 };
      const overlay = doc.createElement("div");
      overlay.id = "satoi-region-overlay";
      overlay.style.position = "fixed";
      overlay.style.left = `${center.x - radius}px`;
      overlay.style.top = `${center.y - radius}px`;
      overlay.style.width = `${radius * 2}px`;
      overlay.style.height = `${radius * 2}px`;
      overlay.style.border = "2px dashed rgba(80, 140, 255, 0.9)";
      overlay.style.borderRadius = "50%";
      overlay.style.pointerEvents = "none";
      overlay.style.zIndex = "2147483646";
      doc.body.appendChild(overlay);
    },
    true,
  );
  return true;
}

/** Прочитанный регион — центр и радиус, либо `null`. */
export function readRegion(doc = globalThis.document) {
  const view = doc?.defaultView ?? globalThis;
  const region = view.__satoiRegion;
  return region ? { x: region.x, y: region.y, radius: region.radius } : null;
}

/** Снять регион и убрать его с страницы. */
export function clearRegion(doc = globalThis.document) {
  const view = doc?.defaultView ?? globalThis;
  view.__satoiRegion = null;
  doc?.getElementById?.("satoi-region-catcher")?.remove();
  doc?.getElementById?.("satoi-region-overlay")?.remove();
  return true;
}

