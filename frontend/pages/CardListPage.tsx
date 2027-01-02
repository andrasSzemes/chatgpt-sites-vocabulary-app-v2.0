import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { loadCardList, type Card, type CardList } from "../api/cards";
import type { LanguageCode } from "../data/languages";
import type { Level } from "../data/levels";
import CloseIcon from "../icons/CloseIcon";
import HighlightIcon from "../icons/HighlightIcon";
import { runAbortable } from "../utils/runAbortable";
import { CloseButton, Header, TopicLayout } from "./TopicPage.styles";
import VocabularyCard from "./cards/VocabularyCard";
import LevelFilters from "./LevelFilters";
import { EmptyState } from "./LibraryPage.styles";
import { CardRows, SelectionTools, TopicTitle } from "./CardListPage.styles";

type CardListPageProps = { topicId: string; returnLanguage: LanguageCode };

export default function CardListPage({ topicId, returnLanguage }: CardListPageProps) {
  // Navigation back to the selected activity
  const { state } = useLocation();
  const navigate = useNavigate();

  // Available cards for this topic
  const [list, setList] = useState<CardList | null>(null);
  const [failed, setFailed] = useState(false);

  // Filters and selection mode for this visit
  const [selected, setSelected] = useState<Level[]>([]);
  const [selectionEnabled, setSelectionEnabled] = useState(false);

  useEffect(() => {
    return runAbortable({
      request: signal => loadCardList(topicId, signal),
      onSuccess: setList,
      onError: () => setFailed(true),
    });
  }, [topicId]);

  function closeList() {
    if (state?.fromTopics) {
      navigate(-1);
    } else {
      const language = list?.topic.target_language ?? returnLanguage;
      navigate({ search: `?language=${language}&activity=cards` }, { replace: true });
    }
  }

  function toggleLevel(level: Level) {
    setSelected(current => current.includes(level)
      ? current.filter(item => item !== level)
      : [...current, level]);
  }

  function removeFromList(id: string) {
    setList(current => current && { ...current, cards: current.cards.filter(card => card.id !== id) });
  }

  function matchesFilter(card: Card) {
    return !selected.length || (card.level !== null && selected.includes(card.level));
  }

  // Count each expression in the active filters. The level badges always use the full list.
  const cards = list?.cards ?? [];
  const counts = new Map<string, number>();
  for (const card of cards) {
    if (!matchesFilter(card)) continue;
    counts.set(card.expression, (counts.get(card.expression) ?? 0) + 1);
  }

  return (
    <TopicLayout lang="en">
      <Header>
        <h1>Card list</h1>
        <CloseButton type="button" onClick={closeList} aria-label="Return to Choose a topic">
          <CloseIcon />
        </CloseButton>
        {list && <TopicTitle>{list.topic.title}</TopicTitle>}
        {cards.length > 0 && (
          <p>
            Save cards for Anki, regenerate examples and translations from the original context,
            or permanently delete cards you don’t need.
          </p>
        )}
      </Header>
      {failed ? (
        <EmptyState role="alert">Could not load cards. Return to the topic list and try again.</EmptyState>
      ) : !list ? (
        <EmptyState role="status">Loading cards…</EmptyState>
      ) : !cards.length ? (
        <EmptyState role="status">No cards are ready yet</EmptyState>
      ) : (
        <>
          <LevelFilters item="card" rows={cards} selected={selected} onToggle={toggleLevel} />
          <SelectionTools>
            <button
              type="button"
              aria-label="Select text"
              aria-pressed={selectionEnabled}
              aria-describedby="selection-hint"
              onClick={() => setSelectionEnabled(current => !current)}
            >
              <HighlightIcon />
            </button>
            <span id="selection-hint" aria-live="polite">
              {selectionEnabled
                ? "Select a phrase in an example. Tap a gray highlight within 60 seconds to undo it."
                : "Turn on selection to create a new card from a word or phrase."}
            </span>
          </SelectionTools>
          <CardRows aria-label="Available cards">
            {counts.size === 0 && <li role="status">No cards are ready yet</li>}
            {/* Keep each example's selections and translations when a filter hides the card. */}
            {cards.map(card => (
              <VocabularyCard
                key={card.id}
                card={card}
                language={list.topic.target_language}
                count={counts.get(card.expression) ?? 0}
                visible={matchesFilter(card)}
                selectionEnabled={selectionEnabled}
                onRemove={removeFromList}
              />
            ))}
          </CardRows>
        </>
      )}
    </TopicLayout>
  );
}
