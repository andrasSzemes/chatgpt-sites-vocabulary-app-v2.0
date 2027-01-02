import type { ReadingSubmission } from "../contract";

function required(value: unknown, limit: number, field: string) {
  if (typeof value !== "string" || !value.trim() || value.length > limit) {
    throw new Error("Missing or invalid " + field);
  }
  return value.trim();
}

/**
 * Work returns each sentence with its translation. Validate the pairs and join
 * the sentences into the text we store. Record each sentence's position in that
 * text so the reader can show its translation when the learner taps a word.
 */
export function buildReading(input: ReadingSubmission) {
  if (input.error !== undefined) throw new Error(required(input.error, 500, "generation error"));
  const title = required(input.title, 300, "title");
  const paragraphs = input.paragraphs;
  if (!Array.isArray(paragraphs) || !paragraphs.length || paragraphs.length > 60) {
    throw new Error("Invalid paragraphs");
  }

  // Construct the text and its UTF-16 ranges together so repeated sentences stay distinct.
  let text = "";
  const translations = [];
  for (const paragraph of paragraphs) {
    if (!Array.isArray(paragraph) || !paragraph.length) throw new Error("Empty paragraph");
    if (text) text += "\n\n";
    for (const [index, item] of paragraph.entries()) {
      const sentence = required(item?.sentence, 2000, "source sentence");
      const translation = required(item?.translation, 3000, "translation");
      if (index > 0) text += " ";
      const start = text.length;
      text += sentence;
      if (text.length > 24000 || translations.length >= 200) throw new Error("Reading too long");
      translations.push({ start, end: text.length, translation });
    }
  }
  return { title, text, translations: JSON.stringify(translations) };
}
