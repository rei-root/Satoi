/** Регион: прямоугольник, в котором ассистент вправе действовать. */

import {
  createRegion,
  isWithinRegion,
  normalizeRegion,
  regionBounds,
} from "../../../extension/src/region.js";

export function run() {
  const region = createRegion({ x: 100, y: 100, width: 200, height: 100 });
  return {
    inside: isWithinRegion(region, { x: 120, y: 150 }),
    onEdge: isWithinRegion(region, { x: 300, y: 200 }),
    outside: isWithinRegion(region, { x: 301, y: 200 }),
    outsideDiagonal: isWithinRegion(region, { x: 120, y: 201 }),
    noRegion: isWithinRegion(null, { x: 0, y: 0 }),
    emptyRegion: isWithinRegion(createRegion({ x: 10, y: 10, width: 0, height: 0 }), {
      x: 10,
      y: 10,
    }),
    legacyCircle: isWithinRegion({ x: 100, y: 100, radius: 50 }, { x: 120, y: 100 }),
    legacyCircleOutside: isWithinRegion({ x: 100, y: 100, radius: 50 }, { x: 200, y: 100 }),
    normalizedLegacy: normalizeRegion({ x: 100, y: 100, radius: 50 }),
    normalizedEmpty: normalizeRegion(null),
    bounds: regionBounds(region),
  };
}
