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
 *
 * Собираются не только поля ввода: вариант ответа на странице — это часто
 * ни `<input type=radio>`, ни кнопка с ролью, а просто элемент с текстом, у
 * которого обработчик клика подвешен изнутри страницы (React и подобные не
 * оставляют в разметке никаких следов). Поэтому в список попадают и
 * элементы с собственным коротким текстом: по такому тексту агент найдёт
 * вариант и нажмёт на него.
 */
export function collectFields(doc = globalThis.document) {
  const actionable = [
    "input",
    "textarea",
    "select",
    "button",
    "a[href]",
    "[contenteditable]",
    "[role=button]",
    "[role=radio]",
    "[role=checkbox]",
    "[role=option]",
    "[role=switch]",
    "[role=tab]",
    "[role=menuitem]",
    "[role=link]",
    "[role=treeitem]",
    "label",
    "summary",
    "[onclick]",
    "[tabindex]:not([tabindex='-1'])",
  ].join(", ");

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

  /** Текст ближайшего короткого предка: строка с названием варианта. */
  function contextText(element, limit = 120) {
    let node = element.parentElement;
    while (node) {
      const text = (node.textContent || "").trim();
      if (text && text.length <= limit) {
        return text;
      }
      node = node.parentElement;
    }
    return "";
  }

  /** Собственный текст элемента: только прямые текстовые узлы. */
  function ownText(element) {
    let text = "";
    for (const node of element.childNodes) {
      if (node.nodeType === 3) {
        text += node.nodeValue ?? "";
      }
    }
    return text.replace(/\s+/g, " ").trim();
  }

  /** Глубина элемента в дереве: чем глубже, тем конкретнее. */
  function depthOf(element) {
    let depth = 0;
    let node = element;
    while (node && node.nodeType === 1) {
      depth += 1;
      node = node.parentElement;
    }
    return depth;
  }

  function labels(element) {
    const parts = [];
    // Подписи одного поля часто повторяются («email» в name и в id) —
    // повтор в названии поля виден пользователю и мешает узнать поле.
    const push = (value, limit = 200) => {
      const text = String(value ?? "").trim();
      if (!text || text.length > limit) {
        return;
      }
      const key = text.toLowerCase();
      // Повтор убираем и вхождением: «Email» и «Email Отправить» — одно и
      // то же поле, показывать надо подпись, а не оба текста.
      if (
        parts.some(
          (item) =>
            item.toLowerCase() === key ||
            item.toLowerCase().includes(key) ||
            key.includes(item.toLowerCase()),
        )
      ) {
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
    push(ownText(element), 80);
    push(contextText(element));
    push(attribute("placeholder"));
    push(attribute("name"));
    push(attribute("id"));
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  /** Похоже ли на настоящую кнопку: роль, обработчик, курсор-указатель. */
  function isInteractive(element, own) {
    if (!own) {
      return false;
    }
    const tag = element.tagName?.toLowerCase() ?? "";
    if (["input", "textarea", "select", "button", "label", "summary", "a"].includes(tag)) {
      return true;
    }
    if (element.getAttribute?.("role")) {
      return true;
    }
    if (element.getAttribute?.("onclick")) {
      return true;
    }
    const view = doc?.defaultView;
    if (view?.getComputedStyle) {
      try {
        if (view.getComputedStyle(element).cursor === "pointer") {
          return true;
        }
      } catch {
        // Стили недоступны — считаем элемент обычным текстом.
      }
    }
    return false;
  }

  const elements = new Set(doc?.querySelectorAll?.(actionable) ?? []);
  // Элементы с собственным коротким текстом: по ним находится вариант
  // ответа, даже если в разметке нет ни поля, ни роли, ни обработчика.
  for (const element of doc?.querySelectorAll?.("*") ?? []) {
    const text = ownText(element);
    if (text && text.length <= 120) {
      elements.add(element);
    }
  }

  const fields = [];
  let index = 0;
  for (const element of elements) {
    const rect = element.getBoundingClientRect?.() ?? {
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    };
    const scrollX = doc?.defaultView?.scrollX ?? 0;
    const scrollY = doc?.defaultView?.scrollY ?? 0;
    const own = ownText(element);
    fields.push({
      id: String(index),
      selector: cssPath(element),
      label: labels(element),
      text: own,
      tag: element.tagName?.toLowerCase() ?? "",
      type: element.getAttribute?.("type") || "",
      role: element.getAttribute?.("role") || "",
      interactive: isInteractive(element, own),
      depth: depthOf(element),
      x: rect.left + rect.width / 2 + scrollX,
      y: rect.top + rect.height / 2 + scrollY,
    });
    index += 1;
  }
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
 * Включить выбор региона.
 *
 * Пользователь рисует прямоугольник: зажал мышь и потянул. Клик без
 * перетаскивания выбирает целый блок страницы под курсором.
 *
 * Слой только показывает рамку и ничего не перехватывает: события слушаются
 * на документе, поэтому под курсором остаётся настоящий элемент страницы —
 * по нему и определяется блок.
 */
export function startRegionPicker(doc = globalThis.document) {
  const view = doc?.defaultView ?? globalThis;
  doc?.getElementById?.("satoi-region-preview")?.remove();
  doc?.getElementById?.("satoi-region-overlay")?.remove();

  // Блоки страницы, которые можно выбрать целиком.
  const blockSelector = [
    "article",
    "section",
    "main",
    "aside",
    "header",
    "footer",
    "nav",
    "form",
    "table",
    "fieldset",
    "blockquote",
    "figure",
    "dialog",
    "ul",
    "ol",
    "[role=region]",
    "[role=group]",
    "[role=radiogroup]",
    "[role=list]",
    "[role=dialog]",
  ].join(", ");

  /** Прямоугольник элемента в координатах страницы. */
  const boxOf = (element) => {
    const rect = element?.getBoundingClientRect?.() ?? {
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    };
    return {
      x: rect.left + (view.scrollX ?? 0),
      y: rect.top + (view.scrollY ?? 0),
      width: rect.width,
      height: rect.height,
    };
  };

  /** Блок страницы под курсором: ближайший контейнер со своим смыслом. */
  const blockRegion = (target) => {
    let node = target;
    while (node && node.nodeType === 1) {
      if (node.matches?.(blockSelector)) {
        return boxOf(node);
      }
      node = node.parentElement;
    }
    return target ? boxOf(target) : null;
  };

  /** Показать рамку выбранного региона. */
  const drawRegion = (region) => {
    if (!region) {
      overlay.style.display = "none";
      return;
    }
    overlay.style.display = "block";
    overlay.style.left = `${region.x - (view.scrollX ?? 0)}px`;
    overlay.style.top = `${region.y - (view.scrollY ?? 0)}px`;
    overlay.style.width = `${region.width}px`;
    overlay.style.height = `${region.height}px`;
  };

  const preview = doc.createElement("div");
  preview.id = "satoi-region-preview";
  preview.style.position = "fixed";
  preview.style.pointerEvents = "none";
  preview.style.border = "1px dashed rgba(80, 140, 255, 0.9)";
  preview.style.background = "rgba(80, 140, 255, 0.08)";
  preview.style.zIndex = "2147483647";
  preview.style.display = "none";
  doc.body.appendChild(preview);

  const overlay = doc.createElement("div");
  overlay.id = "satoi-region-overlay";
  overlay.style.position = "fixed";
  overlay.style.pointerEvents = "none";
  overlay.style.border = "2px dashed rgba(80, 140, 255, 0.9)";
  overlay.style.zIndex = "2147483646";
  overlay.style.display = "none";
  doc.body.appendChild(overlay);

  let start = null;

  const updatePreview = (clientX, clientY) => {
    if (!start) {
      return;
    }
    preview.style.left = `${Math.min(start.clientX, clientX)}px`;
    preview.style.top = `${Math.min(start.clientY, clientY)}px`;
    preview.style.width = `${Math.abs(clientX - start.clientX)}px`;
    preview.style.height = `${Math.abs(clientY - start.clientY)}px`;
  };

  const onDown = (event) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    start = {
      clientX: event.clientX,
      clientY: event.clientY,
      x: event.clientX + (view.scrollX ?? 0),
      y: event.clientY + (view.scrollY ?? 0),
      target: event.target,
    };
    preview.style.display = "block";
    updatePreview(event.clientX, event.clientY);
  };

  const onMove = (event) => {
    if (!start) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    updatePreview(event.clientX, event.clientY);
  };

  const onUp = (event) => {
    if (!start) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    let region = null;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      region = blockRegion(start.target);
    } else {
      region = {
        x: Math.min(start.x, start.x + dx),
        y: Math.min(start.y, start.y + dy),
        width: Math.abs(dx),
        height: Math.abs(dy),
      };
    }
    preview.style.display = "none";
    drawRegion(region);
    view.__satoiRegion = region;
    start = null;
    doc.removeEventListener("mousedown", onDown, true);
    doc.removeEventListener("mousemove", onMove, true);
    doc.removeEventListener("mouseup", onUp, true);
  };

  // События слушаются на окне: так их не перехватит страница, и мышь,
  // отпущенная за пределами окна, всё равно завершит выбор.
  view.addEventListener("mousedown", onDown, true);
  view.addEventListener("mousemove", onMove, true);
  view.addEventListener("mouseup", onUp, true);
  // Нативный перенос мышью (картинка на странице) отменяем: он перехватывает
  // отпускание кнопки, и выбор региона не завершается.
  doc.addEventListener("dragstart", (event) => event.preventDefault(), true);
  return true;
}

/** Прочитанный регион — прямоугольник, либо `null`. */
export function readRegion(doc = globalThis.document) {
  const view = doc?.defaultView ?? globalThis;
  const region = view.__satoiRegion;
  if (!region) {
    return null;
  }
  return {
    x: Number(region.x) || 0,
    y: Number(region.y) || 0,
    width: Number(region.width) || 0,
    height: Number(region.height) || 0,
  };
}

/** Снять регион и убрать его с страницы. */
export function clearRegion(doc = globalThis.document) {
  const view = doc?.defaultView ?? globalThis;
  view.__satoiRegion = null;
  doc?.getElementById?.("satoi-region-preview")?.remove();
  doc?.getElementById?.("satoi-region-overlay")?.remove();
  return true;
}

