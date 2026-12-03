/**
 * Логотипы семейств моделей.
 *
 * Логотип семейства — файл расширения (`extension/assets/ai/<семейство>.png`):
 * настоящие знаки вендоров, которые прислал владелец. Рисованный знак
 * остался только для незнакомых семейств — это общий знак, а не товарный знак
 * какого-то поставщика.
 *
 * Знак собирается через DOM, а не строкой с innerHTML: разметка не должна
 * приходить из данных, даже если эти данные берутся из закрытого списка.
 */

/** Пространство имён SVG. */
const SVG_NS = "http://www.w3.org/2000/svg";

/** Логотип семейства: семейство → путь файла в расширении. */
export const MODEL_LOGOS = {
  claude: "assets/ai/claude.png",
  deepseek: "assets/ai/deepseek.png",
  gemini: "assets/ai/gemini.png",
  gigachat: "assets/ai/gigachat.png",
  glm: "assets/ai/glm.png",
  gpt: "assets/ai/chatgpt.png",
  grok: "assets/ai/grok.png",
  kimi: "assets/ai/kimi.png",
  meta: "assets/ai/meta.png",
  minimax: "assets/ai/minimax.png",
  mistral: "assets/ai/mistral.png",
  qwen: "assets/ai/qwen.png",
};

/** Фигуры общего знака: элементы SVG с атрибутами. */
const GLYPHS = {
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
 * Знак семейства — готовый элемент.
 *
 * Известное семейство — логотип файлом (`<img>`), незнакомое — общий знак,
 * нарисованный кодом. `urlFor` переводит путь файла в адрес расширения.
 */
export function createLogo(document, family, urlFor = (path) => path) {
  if (Object.hasOwn(MODEL_LOGOS, family)) {
    const img = document.createElement("img");
    img.classList.add("model-logo");
    img.src = urlFor(MODEL_LOGOS[family]);
    img.alt = "";
    img.width = 16;
    img.height = 16;
    return img;
  }
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("fill", "currentColor");
  svg.classList.add("model-logo");
  for (const shape of GLYPHS.generic()) {
    const node = document.createElementNS(SVG_NS, shape.tag);
    for (const [name, value] of Object.entries(shape.attrs ?? {})) {
      node.setAttribute(name, value);
    }
    svg.appendChild(node);
  }
  return svg;
}
