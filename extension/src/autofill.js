/**
 * План действий ассистента на странице.
 *
 * Решение принимается здесь, а не в странице: поле разрешено, если его центр
 * попадает в круг региона. Страница получает уже готовый список и только
 * исполняет его. Так правило «вне региона не трогаем» проверяется в одном
 * месте и покрывается обычными тестами.
 */

import { isWithinRegion } from "./region.js";

/** Поля, в которые имеет смысл вводить значение. */
const EDITABLE_TAGS = ["input", "textarea", "select"];

/**
 * Найти поле по описанию от модели.
 * Модель видит страницу глазами пользователя и знает, что поле называется
 * «Email», а не знает селекторов. Поэтому ищем по подписям, а поля ввода
 * предпочитаем кнопкам.
 */
export function matchField(fields, target) {
  const needle = String(target ?? "").trim().toLowerCase();
  const list = fields ?? [];
  if (!needle) {
    return null;
  }
  const label = (field) => String(field?.label ?? "").toLowerCase();
  const exact = list.filter((field) => label(field).includes(needle));
  if (exact.length) {
    return exact.find((field) => EDITABLE_TAGS.includes(field.tag)) ?? exact[0];
  }
  const words = needle.split(/\s+/).filter(Boolean);
  const byWord = list.filter((field) =>
    words.some((word) => label(field).includes(word)),
  );
  return byWord.find((field) => EDITABLE_TAGS.includes(field.tag)) ?? byWord[0] ?? null;
}

/**
 * Разложить действия ассистента на «сделать» и «отклонить».
 *
 * `region` — круг, в котором ассистент вправе действовать. Региона нет —
 * не действует никто: пустой регион означает отсутствие прав, а не
 * отсутствие ограничений.
 */
export function planActions({ actions = [], fields = [], region = null }) {
  const apply = [];
  const rejected = [];
  for (const action of actions ?? []) {
    const field = matchField(fields, action?.target);
    if (!field) {
      rejected.push({ action, reason: "not_found" });
      continue;
    }
    if (!isWithinRegion(region, { x: field.x, y: field.y })) {
      rejected.push({ action, reason: "outside_region" });
      continue;
    }
    const type = action.type === "click" ? "click" : "fill";
    apply.push({
      selector: field.selector,
      type,
      value: type === "fill" ? String(action.value ?? "") : "",
      fieldId: field.id,
    });
  }
  return { apply, rejected };
}
