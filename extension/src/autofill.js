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

/** Типы полей, куда писать нельзя: их выбирают, а не заполняют. */
const CHOICE_TYPES = [
  "radio",
  "checkbox",
  "button",
  "submit",
  "reset",
  "image",
  "file",
];

/**
 * Можно ли в это поле вводить значение.
 * Вариант ответа (радиокнопка, флажок) выбирают, а не заполняют.
 */
export function isEditableField(field) {
  if (!field || !EDITABLE_TAGS.includes(field.tag)) {
    return false;
  }
  const type = String(field.type ?? "").toLowerCase();
  return !CHOICE_TYPES.includes(type);
}

/** Слова, по которым видно, что речь о поле, а не о его названии. */
const FIELD_WORDS = /поле|поля|field|fields|input|ввод|кнопк|button/i;

/** Порядковые числительные: «второе поле», «the second field». */
const ORDINALS = {
  первый: 1,
  первое: 1,
  first: 1,
  второй: 2,
  второе: 2,
  second: 2,
  третий: 3,
  третье: 3,
  third: 3,
  четвёртый: 4,
  четвертый: 4,
  fourth: 4,
};

/**
 * Найти поле по номеру: «второе поле», «поле 2», «second field».
 * Порядок полей — порядок их появления на странице.
 */
export function matchFieldByIndex(fields, target) {
  const text = String(target ?? "").toLowerCase();
  if (!FIELD_WORDS.test(text)) {
    return null;
  }
  let position = null;
  const digits = /(\d+)/.exec(text);
  if (digits) {
    position = Number(digits[1]);
  } else {
    for (const [word, number] of Object.entries(ORDINALS)) {
      if (text.includes(word)) {
        position = number;
        break;
      }
    }
  }
  if (!position || position < 1) {
    return null;
  }
  const list = fields ?? [];
  const editable = list.filter((field) => EDITABLE_TAGS.includes(field.tag));
  const pool = editable.length ? editable : list;
  return pool[position - 1] ?? null;
}

/**
 * Найти поле по описанию от модели.
 *
 * Модель видит страницу глазами пользователя и знает, что элемент называется
 * «Нефть», а не знает селекторов. Поэтому ищем по тексту: сначала по
 * собственному тексту элемента (это и есть названный вариант), затем по
 * подписи и по окружению.
 */
export function matchField(fields, target) {
  const needle = String(target ?? "").trim().toLowerCase();
  const list = fields ?? [];
  if (!needle) {
    return null;
  }
  const own = (field) => String(field?.text ?? "").toLowerCase();
  const label = (field) => String(field?.label ?? "").toLowerCase();

  // Собственный текст элемента — самое точное совпадение: так назван именно
  // этот вариант ответа, а не что-то вокруг него.
  const byOwn = list.filter((field) => own(field).includes(needle));
  if (byOwn.length) {
    return byOwn.sort((a, b) => score(b) - score(a))[0];
  }
  const byLabel = list.filter((field) => label(field).includes(needle));
  if (byLabel.length) {
    return byLabel.sort((a, b) => score(b) - score(a))[0];
  }
  const byIndex = matchFieldByIndex(list, needle);
  if (byIndex) {
    return byIndex;
  }
  const words = needle.split(/\s+/).filter(Boolean);
  const byWord = list.filter((field) =>
    words.some((word) => label(field).includes(word)),
  );
  return byWord.sort((a, b) => score(b) - score(a))[0] ?? null;
}

/**
 * Чем конкретнее совпадение, тем лучше: интерактивный элемент важнее
 * простого текста, а внутри текста важнее тот, что ближе к нужному слову.
 */
function score(field) {
  return (field?.interactive ? 1000 : 0) + (Number(field?.depth) || 0);
}

/**
 * Разложить действия ассистента на «сделать» и «отклонить».
 *
 * `region` — круг, в котором ассистент вправе действовать. Региона нет —
 * не действует никто: пустой регион означает отсутствие прав, а не
 * отсутствие ограничений. Причина отказа возвращается вместе с действием,
 * чтобы пользователю можно было сказать словами, что именно не вышло.
 */
export function planActions({ actions = [], fields = [], region = null }) {
  const apply = [];
  const rejected = [];
  for (const action of actions ?? []) {
    if (!region) {
      rejected.push({ action, reason: "no_region" });
      continue;
    }
    const field = matchField(fields, action?.target);
    if (!field) {
      rejected.push({ action, reason: "not_found" });
      continue;
    }
    if (!isWithinRegion(region, { x: field.x, y: field.y })) {
      rejected.push({ action, reason: "outside_region" });
      continue;
    }
    const requested = String(action?.type ?? "fill");
    let type;
    if (requested === "click" || requested === "choose") {
      type = "click";
    } else {
      // «Заполнить» поле, в которое писать нельзя, — это выбор варианта:
      // так агенту отвечают на тест с радиокнопками.
      type = isEditableField(field) ? "fill" : "click";
    }
    apply.push({
      selector: field.selector,
      type,
      value: type === "fill" ? String(action.value ?? "") : "",
      fieldId: field.id,
      fieldLabel: field.label,
    });
  }
  return { apply, rejected };
}
