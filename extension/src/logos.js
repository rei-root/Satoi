/**
 * Миниатюрные знаки семейств моделей.
 *
 * Это собственные геометрические знаки, намёкающие на семейство, а не
 * товарные знаки вендоров: расширение ставится в чужие браузеры и не должно
 * выдавать себя за официальный продукт того или иного поставщика.
 *
 * Знак собирается через DOM, а не строкой с innerHTML: разметка не должна
 * приходить из данных, даже если эти данные берутся из закрытого списка.
 */

/** Пространство имён SVG. */
const SVG_NS = "http://www.w3.org/2000/svg";

/** Фигуры знака: элементы SVG с атрибутами. */
const GLYPHS = {
  claude: () => {
    const rays = [];
    for (let index = 0; index < 8; index += 1) {
      rays.push({
        tag: "path",
        attrs: {
          d: "M12 10.6 L10.9 3.6 L13.1 3.6 Z",
          transform: `rotate(${(360 / 8) * index} 12 12)`,
        },
      });
    }
    return rays;
  },
  gpt: () => [
    {
      tag: "path",
      attrs: {
        d: "M12 2.6 L19.7 7.3 L19.7 16.7 L12 21.4 L4.3 16.7 L4.3 7.3 Z",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linejoin": "round",
      },
    },
  ],
  gemini: () => [
    {
      tag: "path",
      attrs: { d: "M12 2.4 L13.9 10.1 L21.6 12 L13.9 13.9 L12 21.6 L10.1 13.9 L2.4 12 L10.1 10.1 Z" },
    },
  ],
  llama: () => [
    {
      tag: "path",
      attrs: {
        d: "M6 3.4 L8.4 6.6 L15.6 6.6 L18 3.4 L18.6 9.2 C19.6 12 19 16.4 16.6 18.6 C14.6 20.4 9.4 20.4 7.4 18.6 C5 16.4 4.4 12 5.4 9.2 Z",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linejoin": "round",
      },
    },
  ],
  mistral: () => [
    {
      tag: "path",
      attrs: {
        d: "M3.4 6.2 H20.6 M3.4 11.4 H20.6 M3.4 16.6 H20.6",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "2.2",
        "stroke-linecap": "round",
      },
    },
  ],
  deepseek: () => [
    {
      tag: "path",
      attrs: {
        d: "M3.4 15.6 C6.6 19.2 11 20.4 14.8 19 C17.4 18 19.4 15.8 20.6 12.6 C17.4 14 14.6 14 12 12.8 C8.8 11.4 5.8 11.4 3.4 12.8 Z",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linejoin": "round",
      },
    },
  ],
  qwen: () => [
    {
      tag: "path",
      attrs: {
        d: "M12 3 L20 7.5 L20 16.5 L12 21 L4 16.5 L4 7.5 Z",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linejoin": "round",
      },
    },
    { tag: "circle", attrs: { cx: "12", cy: "12", r: "2.4" } },
  ],
  grok: () => [
    {
      tag: "circle",
      attrs: {
        cx: "12",
        cy: "12",
        r: "8.4",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
      },
    },
    {
      tag: "path",
      attrs: {
        d: "M8.6 8.6 L15.4 15.4 M15.4 8.6 L8.6 15.4",
        stroke: "currentColor",
        "stroke-width": "1.8",
        "stroke-linecap": "round",
      },
    },
  ],
  generic: () => [
    {
      tag: "circle",
      attrs: {
        cx: "12",
        cy: "12",
        r: "7.6",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.8",
      },
    },
    { tag: "circle", attrs: { cx: "12", cy: "12", r: "2.2" } },
  ],
};

/**
 * Знак семейства — готовый элемент SVG.
 * Неизвестное семейство — общий знак.
 */
export function createLogo(document, family) {
  const key = Object.hasOwn(GLYPHS, family) ? family : "generic";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("fill", "currentColor");
  svg.classList.add("model-logo");
  for (const shape of GLYPHS[key]()) {
    const node = document.createElementNS(SVG_NS, shape.tag);
    for (const [name, value] of Object.entries(shape.attrs ?? {})) {
      node.setAttribute(name, value);
    }
    svg.appendChild(node);
  }
  return svg;
}
