/** План действий: что разрешено внутри региона и что отклонено. */

import { matchField, planActions } from "../../../extension/src/autofill.js";

const FIELDS = [
  { id: "0", selector: "#email", label: "Email address", tag: "input", x: 100, y: 100 },
  { id: "1", selector: "#phone", label: "Phone number", tag: "input", x: 900, y: 100 },
  { id: "2", selector: "#submit", label: "Send", tag: "button", x: 120, y: 130 },
];

export function run() {
  const region = { x: 100, y: 100, radius: 50 };
  return {
    insidePlan: planActions({
      actions: [
        { type: "fill", target: "Email", value: "user@example.com" },
        { type: "fill", target: "Phone", value: "+7999" },
      ],
      fields: FIELDS,
      region,
    }),
    clickInside: planActions({
      actions: [{ type: "click", target: "Send" }],
      fields: FIELDS,
      region,
    }),
    withoutRegion: planActions({
      actions: [{ type: "fill", target: "Email", value: "user@example.com" }],
      fields: FIELDS,
      region: null,
    }),
    unknownField: planActions({
      actions: [{ type: "fill", target: "Ни такого поля", value: "x" }],
      fields: FIELDS,
      region,
    }),
    matchExact: matchField(FIELDS, "Phone number")?.id,
    matchPartial: matchField(FIELDS, "phone")?.id,
    matchMissing: matchField(FIELDS, "нет такого") ?? null,
  };
}
