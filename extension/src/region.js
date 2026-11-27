/**
 * Регион, внутри которого ассистент вправе действовать.
 *
 * Регион — прямоугольник в координатах страницы: левый верхний угол и
 * размер. Его рисует пользователь: зажал мышь и потянул. Клик без
 * перетаскивания выбирает целый блок страницы под курсором.
 *
 * Прежний формат — круг с центром и радиусом — тоже понимается: сохранённые
 * регионы старой версии продолжают работать.
 */

/** Собрать прямоугольный регион. */
export function createRegion({ x, y, width, height }) {
  return {
    x: Number(x) || 0,
    y: Number(y) || 0,
    width: Number(width) || 0,
    height: Number(height) || 0,
  };
}

/** Привести регион к единому виду. Старый круг — во вписанный квадрат. */
export function normalizeRegion(region) {
  if (!region || typeof region !== "object") {
    return null;
  }
  const width = Number(region.width);
  const height = Number(region.height);
  if (Number.isFinite(width) && Number.isFinite(height)) {
    if (!(width > 0) || !(height > 0)) {
      return null;
    }
    return {
      x: Number(region.x) || 0,
      y: Number(region.y) || 0,
      width,
      height,
    };
  }
  const radius = Number(region.radius);
  if (!Number.isFinite(radius) || radius <= 0) {
    return null;
  }
  // Круг превращается в вписанный квадрат: он не выходит за прежний круг.
  return {
    x: Number(region.x) || 0,
    y: Number(region.y) || 0,
    width: radius,
    height: radius,
  };
}

/** Точка вне региона — всегда запрещена: региона нет, значит и прав нет. */
export function isWithinRegion(region, point) {
  if (!region || !point) {
    return false;
  }
  const px = Number(point.x);
  const py = Number(point.y);
  if (!Number.isFinite(px) || !Number.isFinite(py)) {
    return false;
  }
  const width = Number(region.width);
  const height = Number(region.height);
  if (Number.isFinite(width) && Number.isFinite(height)) {
    if (!(width > 0) || !(height > 0)) {
      return false;
    }
    const left = Number(region.x);
    const top = Number(region.y);
    return px >= left && px <= left + width && py >= top && py <= top + height;
  }
  const radius = Number(region.radius);
  if (!Number.isFinite(radius) || radius <= 0) {
    return false;
  }
  return Math.hypot(px - Number(region.x), py - Number(region.y)) <= radius;
}

/** Прямоугольник, который занимает регион — для показа на странице. */
export function regionBounds(region) {
  const width = Number(region?.width);
  const height = Number(region?.height);
  if (Number.isFinite(width) && Number.isFinite(height)) {
    return {
      left: Number(region?.x || 0),
      top: Number(region?.y || 0),
      width,
      height,
    };
  }
  const radius = Number(region?.radius) || 0;
  return {
    left: Number(region?.x || 0) - radius,
    top: Number(region?.y || 0) - radius,
    width: radius * 2,
    height: radius * 2,
  };
}

