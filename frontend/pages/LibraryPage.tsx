import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import type { ReadingScope } from "../api/readings";
import { levels, type Level } from "../data/levels";
import { useLibrary } from "../hooks/useReadings";
import CloseIcon from "../icons/CloseIcon";
import { CloseButton, Header, TopicLayout } from "./TopicPage.styles";
import {
  EmptyState, Filters, PrepareButton, ReadingList, ReadingRow, ReadingLabel,
} from "./LibraryPage.styles";
import PrepareReadingsDialog from "./dialogs/PrepareReadingsDialog";

export default function LibraryPage({ language, topicId }: ReadingScope) {
  // Keep the selected difficulty levels while a reading is open.
  const [selected, setSelected] = useState<Level[]>([]);

  // Prepare new readings dialog
  const [isPrepareDialogOpen, setIsPrepareDialogOpen] = useState(false);

  // Navigation to the topic list and individual readings
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  // Reading list and its saved scroll position
  const list = useRef<HTMLUListElement>(null);
  const scrollTop = useRef(0);

  // Load the list on entry and refresh it when the reading closes.
  const { data: library, failed } = useLibrary({ language, topicId });

  // Restore the previous scroll position when the list reappears and again when fresh data arrives.
  useEffect(() => {
    if (list.current) list.current.scrollTop = scrollTop.current;
  }, [library]);

  function closeLibrary() {
    if (state?.fromTopics) {
      navigate(-1);
    } else {
      navigate({ search: `?language=${language}` }, { replace: true });
    }
  }

  function openReading(id: string) {
    scrollTop.current = list.current?.scrollTop ?? 0;
    const next = new URLSearchParams(params);
    next.set("reading", id);
    setParams(next, { state: { ...state, fromLibrary: true } });
  }

  const readings = library?.readings ?? [];
  const visible = selected.length ? readings.filter(row => selected.includes(row.level)) : readings;

  function toggleLevel(level: Level) {
    setSelected(current => current.includes(level)
      ? current.filter(item => item !== level)
      : [...current, level]);
    if (list.current) list.current.scrollTop = 0;
    scrollTop.current = 0;
  }

  const prepare = (
    <PrepareButton
      type="button"
      aria-haspopup="dialog"
      onClick={() => setIsPrepareDialogOpen(true)}
    >
      Prepare new readings
    </PrepareButton>
  );

  return (
    <TopicLayout lang="en">
      <Header>
        <h1>{library?.topic.title ?? "Reading Library"}</h1>
        <CloseButton type="button" onClick={closeLibrary} aria-label="Return to Choose a topic">
          <CloseIcon />
        </CloseButton>
        {readings.length > 0 && <p>Select one or more difficulty levels if you want to filter the list.</p>}
      </Header>
      {failed ? (
        <EmptyState role="alert">
          <p>Could not load readings. Return to the topic list and try again.</p>
        </EmptyState>
      ) : !library ? (
        <EmptyState role="status">Loading readings…</EmptyState>
      ) : readings.length === 0 ? (
        <EmptyState>
          <p>No readings are available for this topic yet.</p>
          {prepare}
        </EmptyState>
      ) : (
        <>
          <Filters role="group" aria-label="Filter readings by difficulty level">
            {levels.map(level => {
              const count = readings.filter(row => row.level === level).length;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={selected.includes(level)}
                  aria-label={`${level}, ${count} available ${count === 1 ? "reading" : "readings"}`}
                  onClick={() => toggleLevel(level)}
                >
                  {level}
                  {count > 0 && <span>{count}</span>}
                </button>
              );
            })}
          </Filters>
          <ReadingLabel>Reading</ReadingLabel>
          <ReadingList ref={list} aria-label="Reading library">
            {!visible.length && <li role="status">No available readings match the selected levels.</li>}
            {visible.map(reading => (
              <li key={reading.id}>
                <ReadingRow type="button" onClick={() => openReading(reading.id)}>
                  <span lang={language}>{reading.title}</span>
                  {reading.in_progress && <small>In progress</small>}
                  <strong>{reading.level}</strong>
                </ReadingRow>
              </li>
            ))}
          </ReadingList>
          {prepare}
        </>
      )}
      {isPrepareDialogOpen && (
        <PrepareReadingsDialog
          language={language}
          topicId={topicId}
          onClose={() => setIsPrepareDialogOpen(false)}
        />
      )}
    </TopicLayout>
  );
}
