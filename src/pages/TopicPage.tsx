import { useCallback, useEffect, useRef, useState } from "react";
import { loadTopics, type Topic } from "../data/topics";
import TopicDialog from "./TopicDialog";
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
  TopicHeading,
  TopicLayout,
  TopicList,
  TopicRow,
} from "./TopicPage.styles";

type TopicPageProps = {
  language: LanguageCode;
  onClose: () => void;
};

export default function TopicPage({ language, onClose }: TopicPageProps) {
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

  function topicSaved() {
    setForm(null);
    refreshTopics();
  }

  return (
    <TopicLayout lang="en">
      <Header>
        <h1>Choose a topic</h1>
        <CloseButton type="button" onClick={onClose} aria-label="Return to the Start Page">
          <CloseIcon />
        </CloseButton>
        <p>
          Choose an activity to see the reading or card counts for each topic. Click a topic row
          to read an article or review the available cards.
        </p>
      </Header>

      <ActivitySwitch role="group" aria-label="Choose an activity">
        <button type="button" disabled aria-pressed="true">
          <BookIcon />
          Read an article
        </button>
        <button type="button" disabled aria-pressed="false">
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
      <TopicList ref={list} aria-label={`Reading counts by topic (${language})`}>
        {loadState === "error" && (
          <li role="alert">
            {topics
              ? "Topic saved. Could not refresh the list. Reload the page to edit topics."
              : "Could not load topics. Reload the page to try again."}
          </li>
        )}
        {loadState === "loading" && (
          <li role="status">{topics ? "Topic saved. Refreshing topics…" : "Loading topics…"}</li>
        )}
        {topics?.map(topic => (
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
            <span>{topic.title}</span>
            <span aria-label={`Finished: ${topic.finished}`}>{topic.finished}</span>
            <span aria-label={`Preparing: ${topic.preparing}`}>{topic.preparing}</span>
            <strong aria-label={`Available: ${topic.available}`}>{topic.available}</strong>
          </TopicRow>
        ))}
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
        <TopicDialog topic={form.topic} onSaved={topicSaved} onClose={() => setForm(null)} />
      )}
    </TopicLayout>
  );
}
