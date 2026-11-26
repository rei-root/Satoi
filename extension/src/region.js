/**
 * Регион, внутри которого ассистент вправе нажимать и заполнять поля.
 *
 * Регион — круг: центр в координатах страницы и радиус в пикселях.
 * Координаты страницы, а не экрана: при прокрутке регион остаётся на месте.
 */

/** Собрать регион из центра и радиуса. */
export function createRegion({ x, y, radius }) {
  return {
    x: Number(x) || 0,
    y: Number(y) || 0,
    radius: Number(radius) || 0,
  };
}

/** Точка вне региона — всегда запрещена: региона нет, значит и прав нет. */
export function isWithinRegion(region, point) {
  if (!region || !point) {
    return false;
  }
  const radius = Number(region.radius);
  if (!Number.isFinite(radius) || radius <= 0) {
    return false;
  }
  const dx = Number(point.x) - Number(region.x);
  const dy = Number(point.y) - Number(region.y);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    return false;
  }
  return Math.hypot(dx, dy) <= radius;
}

/** Прямоугольник, который занимает регион — для показа на странице. */
export function regionBounds(region) {
  const radius = Number(region?.radius) || 0;
  return {
    left: Number(region?.x || 0) - radius,
    top: Number(region?.y || 0) - radius,
    width: radius * 2,
    height: radius * 2,
  };
}
