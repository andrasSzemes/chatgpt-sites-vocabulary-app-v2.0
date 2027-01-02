import { useState } from "react";
import { applyCardAction, type Card, type CardAction } from "../../api/cards";
import type { LanguageCode } from "../../data/languages";
import { useHighlights, type HighlightError } from "../../hooks/useHighlights";
import { useTextSelection } from "../../hooks/useTextSelection";
import HighlightedText from "../HighlightedText";
import DeleteIcon from "../../icons/DeleteIcon";
import RegenerateIcon from "../../icons/RegenerateIcon";
import SaveIcon from "../../icons/SaveIcon";
import TranslateIcon from "../../icons/TranslateIcon";
import { CardRow, Actions, Example, Feedback } from "../CardListPage.styles";

type VocabularyCardProps = {
  card: Card;
  language: LanguageCode;
  count: number;
  visible: boolean;
  selectionEnabled: boolean;
  onRemove: (id: string) => void;
};

export default function VocabularyCard({ card, language, count, visible, selectionEnabled, onRemove }: VocabularyCardProps) {
  // Card controls and feedback
  const [translated, setTranslated] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<HighlightError | null>(null);

  // Extra selections live only for this visit. The example's own expression stays yellow.
  const highlights = useHighlights({ type: "card", id: card.id }, [], setError);
  const selection = useTextSelection(selectionEnabled, highlights, message => setError({ message }));

  // Stored example and position of the original expression
  const { context, focusStart, focusEnd } = card;
  const focus = focusStart !== null && focusEnd !== null
    ? { start: focusStart, end: focusEnd }
    : undefined;

  // Screen reader labels
  const translationsLabel = `${translated ? "Hide" : "Show"} translations for ${card.expression}`;
  const countLabel = `${count} available ${count === 1 ? "card" : "cards"} for ${card.expression}`;

  async function handleAction(action: CardAction) {
    setError(null);
    setUpdating(true);
    try {
      await applyCardAction(card.id, action);
      onRemove(card.id);
    } catch {
      setError({ message: "Could not update this card. Reopen the list to check its status." });
      setUpdating(false);
    }
  }

  return (
    <CardRow hidden={!visible} aria-label={card.expression}>
      <header>
        {(card.expression_translation || card.context_translation) && (
          <button
            type="button"
            onClick={() => setTranslated(current => !current)}
            aria-expanded={translated}
            aria-label={translationsLabel}
          >
            <TranslateIcon />
          </button>
        )}
        <h2 lang={language}>{card.expression}</h2>
        {card.level && <span>{card.level}</span>}
        <span aria-label={countLabel}>×{count}</span>
        <Actions disabled={updating} aria-label="Card actions">
          <button
            type="button"
            onClick={() => handleAction("delete")}
            title="Delete permanently"
            aria-label="Delete permanently"
          >
            <DeleteIcon />
          </button>
          <button
            type="button"
            onClick={() => handleAction("regenerate")}
            title="Regenerate"
            aria-label="Regenerate"
          >
            <RegenerateIcon />
          </button>
          <button
            type="button"
            onClick={() => handleAction("approve")}
            title="Save to Anki"
            aria-label="Save to Anki"
          >
            <SaveIcon />
          </button>
        </Actions>
      </header>
      {translated && card.expression_translation && (
        <p lang={card.translation_language}>{card.expression_translation}</p>
      )}
      {context && (
        <Example>
          <p lang={language} data-start={0} data-selection-enabled={selectionEnabled} {...selection.events}>
            <HighlightedText
              text={context}
              range={{ start: 0, end: context.length }}
              focus={focus}
              selection={selection}
            />
          </p>
          {translated && card.context_translation && <p lang={card.translation_language}>{card.context_translation}</p>}
        </Example>
      )}
      {error && (
        <Feedback role="alert">
          {error.message}
          {error.retry && <button type="button" onClick={error.retry}>Try again</button>}
        </Feedback>
      )}
    </CardRow>
  );
}
