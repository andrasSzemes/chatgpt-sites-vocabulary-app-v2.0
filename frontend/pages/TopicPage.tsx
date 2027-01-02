import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { loadTopics, type Topic } from "../api/topics";
import TopicDialog from "./dialogs/TopicDialog";
import type { LanguageCode } from "../data/languages";
import BookIcon from "../icons/BookIcon";
import CardListIcon from "../icons/CardListIcon";
import CloseIcon from "../icons/CloseIcon";
import EditIcon from "../icons/EditIcon";
import {
  ActivitySwitch,
  AddTopicButton,
  CloseButton,
  EditButton,
  Header,
  LoadingDots,
  TopicHeading,
  TopicLayout,
  TopicList,
  TopicRow,
} from "./TopicPage.styles";

type TopicPageProps = {
  language: LanguageCode;
  showCards: boolean;
};

export default function TopicPage({ language, showCards }: TopicPageProps) {
  // Activity and navigation
  const { state, search } = useLocation();
  const navigate = useNavigate();

  // Shared topic list and editing dialog
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [form, setForm] = useState<{ topic?: Topic } | null>(null);
  const list = useRef<HTMLUListElement>(null);

  const refreshTopics = useCallback(async () => {
    setLoadState("loading");
    list.current?.scrollTo(0, 0);
    try {
      const rows = await loadTopics(language);
      setTopics(rows);
      setLoadState("ready");
    } catch {
      setLoadState("error");
    }
  }, [language]);

  useEffect(() => {
    refreshTopics();
  }, [refreshTopics]);

  // Replace this history entry so Back still returns to the Start Page after switching.
  function switchActivity(activity: "readings" | "cards") {
    const current = showCards ? "cards" : "readings";
    if (activity === current) return;

    const next = new URLSearchParams(search);
    if (activity === "cards") next.set("activity", "cards");
    else next.delete("activity");
    navigate({ search: next.toString() }, { replace: true, state });
  }

  function closeTopics() {
    if (state?.fromStart) {
      navigate(-1);
    } else {
      navigate({ search: "" }, { replace: true });
    }
  }

  function topicSaved() {
    setForm(null);
    refreshTopics();
  }

  return (
    <TopicLayout lang="en">
      <Header>
        <h1>Choose a topic</h1>
        <CloseButton type="button" onClick={closeTopics} aria-label="Return to the Start Page">
          <CloseIcon />
        </CloseButton>
        <p>
          Choose an activity to see the reading or card counts for each topic. Click a topic row
          to read an article or review the available cards.
        </p>
      </Header>

      <ActivitySwitch role="group" aria-label="Choose an activity">
        <button type="button" aria-pressed={!showCards} onClick={() => switchActivity("readings")}>
          <BookIcon />
          Read an article
        </button>
        <button type="button" aria-pressed={showCards} onClick={() => switchActivity("cards")}>
          <CardListIcon />
          Card list
        </button>
      </ActivitySwitch>

      <TopicHeading>
        <span>Topic</span>
        <span>Finished</span>
        <span>Preparing</span>
        <span>Available</span>
      </TopicHeading>
      <TopicList ref={list} aria-label={`${showCards ? "Card" : "Reading"} counts by topic (${language})`}>
        {loadState === "error" && (
          <li role="alert">
            {topics
              ? "Could not refresh the list. Reload the page to edit topics."
              : "Could not load topics. Reload the page to try again."}
          </li>
        )}
        {loadState === "loading" && (
          <LoadingDots role="status" aria-label={topics ? "Refreshing topics…" : "Loading topics…"}>
            <span />
            <span />
            <span />
          </LoadingDots>
        )}
        {topics?.map(topic => {
          const { finished, preparing, available } = showCards ? topic.cardCounts : topic.readingCounts;
          return (
            <TopicRow key={topic.id}>
              <EditButton
                type="button"
                disabled={loadState !== "ready"}
                aria-haspopup="dialog"
                aria-label={`Edit topic: ${topic.title}`}
                onClick={() => setForm({ topic })}
              >
                <EditIcon />
              </EditButton>
              <span>
                <Link
                  to={{ search: `${search}&topic=${encodeURIComponent(topic.id)}` }}
                  state={{ fromTopics: true }}
                >
                  {topic.title}
                </Link>
              </span>
              <span aria-label={`Finished: ${finished}`}>{finished}</span>
              <span aria-label={`Preparing: ${preparing}`}>{preparing}</span>
              <strong aria-label={`Available: ${available}`}>{available}</strong>
            </TopicRow>
          );
        })}
      </TopicList>

      <AddTopicButton
        type="button"
        aria-haspopup="dialog"
        disabled={loadState !== "ready"}
        onClick={() => setForm({})}
      >
        Add new topic
      </AddTopicButton>
      {form && (
        <TopicDialog language={language} topic={form.topic} onSaved={topicSaved} onClose={() => setForm(null)} />
      )}
    </TopicLayout>
  );
}
