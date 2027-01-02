import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { loadCardList, type Card, type CardList } from "../api/cards";
import type { LanguageCode } from "../data/languages";
import type { Level } from "../data/levels";
import CloseIcon from "../icons/CloseIcon";
import TranslateIcon from "../icons/TranslateIcon";
import { runAbortable } from "../utils/runAbortable";
import { CloseButton, Header, TopicLayout } from "./TopicPage.styles";
import LevelFilters from "./LevelFilters";
import { EmptyState, ReadingList } from "./LibraryPage.styles";
import { CardRow, TopicTitle } from "./CardListPage.styles";

type CardListPageProps = { language: LanguageCode; topicId: string };

export default function CardListPage({ language, topicId }: CardListPageProps) {
  // Return to the activity selected on the Topic Page.
  const { state } = useLocation();
  const navigate = useNavigate();

  // Available cards and difficulty filters for this visit
  const [list, setList] = useState<CardList | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Level[]>([]);

  useEffect(() => {
    return runAbortable({
      request: signal => loadCardList(topicId, language, signal),
      onSuccess: setList,
      onError: () => setFailed(true),
    });
  }, [topicId, language]);

  function closeList() {
    if (state?.fromTopics) navigate(-1);
    else navigate({ search: `?language=${language}&activity=cards` }, { replace: true });
  }

  function toggleLevel(level: Level) {
    setSelected(current => current.includes(level)
      ? current.filter(item => item !== level)
      : [...current, level]);
  }

  // Filter the available cards without changing the level counts.
  const cards = list?.cards ?? [];
  const visible = selected.length ? cards.filter(card => card.level && selected.includes(card.level)) : cards;

  // Repeated expressions keep their own cards and share a count within the current filter.
  const counts = new Map<string, number>();
  for (const card of visible) counts.set(card.expression, (counts.get(card.expression) ?? 0) + 1);

  return (
    <TopicLayout lang="en">
      <Header>
        <h1>Card list</h1>
        <CloseButton type="button" onClick={closeList} aria-label="Return to Choose a topic">
          <CloseIcon />
        </CloseButton>
        {list && <TopicTitle>{list.topic.title}</TopicTitle>}
        {cards.length > 0 && <p>Choose levels to filter the list. Tap the translation icon to show both translations.</p>}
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
          <ReadingList key={selected.join(",")} aria-label="Available cards">
            {visible.length === 0 && <li role="status">No cards match the selected levels.</li>}
            {visible.map(card => (
              <VocabularyCard key={card.id} card={card} language={language} count={counts.get(card.expression) ?? 1} />
            ))}
          </ReadingList>
        </>
      )}
    </TopicLayout>
  );
}

type VocabularyCardProps = { card: Card; language: LanguageCode; count: number };

function VocabularyCard({ card, language, count }: VocabularyCardProps) {
  const [translated, setTranslated] = useState(false);
  const { context, focusStart, focusEnd } = card;

  return (
    <CardRow>
      <header>
        {(card.expression_translation || card.context_translation) && (
          <button
            type="button"
            onClick={() => setTranslated(current => !current)}
            aria-expanded={translated}
            aria-label={`${translated ? "Hide" : "Show"} translations for ${card.expression}`}
          >
            <TranslateIcon />
          </button>
        )}
        <h2 lang={language}>{card.expression}</h2>
        {card.level && <span>{card.level}</span>}
        <span aria-label={`${count} available cards for ${card.expression}`}>×{count}</span>
      </header>
      {translated && card.expression_translation && (
        <p lang={card.translation_language}>{card.expression_translation}</p>
      )}
      {context && (
        <div>
          <p lang={language}>
            {focusStart !== null && focusEnd !== null ? (
              <>
                {context.slice(0, focusStart)}
                <mark>{context.slice(focusStart, focusEnd)}</mark>
                {context.slice(focusEnd)}
              </>
            ) : context}
          </p>
          {translated && card.context_translation && <p lang={card.translation_language}>{card.context_translation}</p>}
        </div>
      )}
    </CardRow>
  );
}
