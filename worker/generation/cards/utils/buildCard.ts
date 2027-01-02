import { levels, type CardSubmission } from "../contract";

function required(value: unknown, limit: number, field: string) {
  if (typeof value !== "string" || !value.trim() || value.length > limit || /[\p{Cs}\p{Cc}]/u.test(value)) {
    throw new Error("Missing or invalid " + field);
  }
  return value.trim();
}

/**
 * Validate the card returned by Work and check that the supplied offsets
 * select the intended expression in the example sentence. Normalize the
 * heading and return the fields to save on the existing card.
 */
export function buildCard(input: CardSubmission) {
  if (input.error !== undefined) throw new Error(required(input.error, 500, "generation error"));
  const level = input.expression_difficulty;
  if (!level || !levels.includes(level)) throw new Error("Invalid CEFR level");

  const context = required(input.context, 4000, "context");
  const focus = required(input.focus_expression, 1000, "focus expression");
  const { start, end } = input;
  // Trimming the sentence would invalidate the offsets supplied by Work.
  if (context !== input.context || start == null || end == null ||
      !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
      start < 0 || end <= start || end > context.length || context.slice(start, end) !== focus ||
      !/[\p{L}\p{N}\p{S}]/u.test(focus)) {
    throw new Error("Invalid focus range");
  }

  return {
    context, start, end, level,
    normalized: required(input.expression_normalized, 500, "heading").normalize("NFC").replace(/\s+/gu, " "),
    translation: required(input.expression_translation, 1000, "expression translation"),
    contextTranslation: required(input.context_translation, 4000, "context translation"),
  };
}
