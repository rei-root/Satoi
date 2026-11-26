/** Регион: круг, в котором ассистент вправе действовать. */

import { createRegion, isWithinRegion, regionBounds } from "../../../extension/src/region.js";

export function run() {
  const region = createRegion({ x: 100, y: 100, radius: 50 });
  return {
    inside: isWithinRegion(region, { x: 120, y: 100 }),
    onEdge: isWithinRegion(region, { x: 150, y: 100 }),
    outside: isWithinRegion(region, { x: 151, y: 100 }),
    outsideDiagonal: isWithinRegion(region, { x: 130, y: 130 }),
    noRegion: isWithinRegion(null, { x: 0, y: 0 }),
    zeroRadius: isWithinRegion(createRegion({ x: 10, y: 10, radius: 0 }), { x: 10, y: 10 }),
    bounds: regionBounds(region),
  };
}
