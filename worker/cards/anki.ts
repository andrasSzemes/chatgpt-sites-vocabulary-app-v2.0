import { uuidV4 } from "../utils/uuid";

export const markCardsAsSavedTool = {
  name: "mark_cards_as_saved",
  description: `Confirm one or more approved cards after Anki has saved their notes.
Supply only card IDs confirmed by Anki. This tool updates the Site's records only.
The saved list includes previous confirmations. Check not_found and wrong_status for skipped IDs.`,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["card_ids"],
    properties: {
      card_ids: { type: "array", minItems: 1, items: { type: "string", pattern: uuidV4.source } },
    },
  },
};

export function confirmedCardIds(input: unknown) {
  if (!input || typeof input !== "object" || !("card_ids" in input) || Object.keys(input).length !== 1) {
    return null;
  }

  const ids = input.card_ids;
  if (!Array.isArray(ids) || ids.length === 0 || !ids.every(id => typeof id === "string" && uuidV4.test(id))) {
    return null;
  }
  return [...new Set<string>(ids)];
}
