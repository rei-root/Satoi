/** Объяснение ошибок: что пользователю показывают вместо кодов. */

import { ChatError, explainError } from "../../../extension/src/errors.js";

export function run() {
  const explain = (status, kind = "http", message = "") =>
    explainError(new ChatError(message, { status, kind }));
  return {
    unauthorized: explain(401),
    forbidden: explain(403),
    notFound: explain(404),
    tooLarge: explain(413),
    rateLimit: explain(429),
    provider: explain(503),
    network: explain(0, "network"),
    empty: explain(0, "empty"),
    imageNotSupported: explain(400, "http", "image format is not supported"),
    imagesRejected: explainError(new ChatError("HTTP 400", { status: 400 }), {
      hasImages: true,
    }),
    imagesRejectedWithoutImages: explainError(new ChatError("HTTP 400", { status: 400 })),
    unknown: explain(0, "unknown"),
    plainError: explainError(new Error("что-то сломалось")),
  };
}
