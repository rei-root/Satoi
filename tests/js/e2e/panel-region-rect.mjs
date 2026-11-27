/**
 * Регион прямоугольником: его рисуют мышью, а кликом выбирают целый блок
 * страницы.
 */

import {
  bindModel,
  createPanelEnv,
  flush,
  waitFor,
} from "../helpers.mjs";

/** Нажать и потянуть по странице. */
function drag(window, target, from, to) {
  target.dispatchEvent(
    new window.MouseEvent("mousedown", {
      clientX: from.x,
      clientY: from.y,
      button: 0,
      bubbles: true,
    }),
  );
  target.dispatchEvent(
    new window.MouseEvent("mousemove", {
      clientX: to.x,
      clientY: to.y,
      button: 0,
      bubbles: true,
    }),
  );
  target.dispatchEvent(
    new window.MouseEvent("mouseup", {
      clientX: to.x,
      clientY: to.y,
      button: 0,
      bubbles: true,
    }),
  );
}

/** Клик без перетаскивания. */
function click(window, target, at) {
  target.dispatchEvent(
    new window.MouseEvent("mousedown", {
      clientX: at.x,
      clientY: at.y,
      button: 0,
      bubbles: true,
    }),
  );
  target.dispatchEvent(
    new window.MouseEvent("mouseup", {
      clientX: at.x,
      clientY: at.y,
      button: 0,
      bubbles: true,
    }),
  );
}

export async function run() {
  const env = await createPanelEnv();
  const { document, window, pageDocument } = env;

  const block = pageDocument.createElement("section");
  block.id = "block";
  block.innerHTML = "<p>Вопрос теста</p><span>Вариант</span>";
  block.getBoundingClientRect = () => ({
    left: 40,
    top: 60,
    width: 500,
    height: 300,
    right: 540,
    bottom: 360,
  });
  pageDocument.body.appendChild(block);
  const inside = block.querySelector("span");

  await bindModel(document, {
    name: "Gateway",
    provider: "openai",
    baseUrl: "https://gateway.example/v1",
    modelId: "gpt-4o",
    apiKey: "sk-test-key",
  });

  // Регион рисуют перетаскиванием.
  const first = env.panel.selectRegion();
  await waitFor(() => pageDocument.getElementById("satoi-region-preview"), {
    label: "предпросмотр региона",
  });
  drag(window, inside, { x: 100, y: 100 }, { x: 400, y: 300 });
  await first;

  const drawn = {
    region: env.panel.state.region,
    status: document.getElementById("region-status").textContent,
  };

  // Кликом выбирают целый блок под курсором.
  await env.panel.clearSelectedRegion();
  const second = env.panel.selectRegion();
  await waitFor(() => pageDocument.getElementById("satoi-region-preview"), {
    label: "предпросмотр региона",
  });
  click(window, inside, { x: 100, y: 100 });
  await second;

  const picked = {
    region: env.panel.state.region,
    status: document.getElementById("region-status").textContent,
  };

  return { drawn, picked };
}
