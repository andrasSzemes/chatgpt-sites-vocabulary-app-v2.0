import { cardEvent } from "./cards/contract";
import { readingEvent } from "./readings/contract";

export const events = { readings: readingEvent, cards: cardEvent };
