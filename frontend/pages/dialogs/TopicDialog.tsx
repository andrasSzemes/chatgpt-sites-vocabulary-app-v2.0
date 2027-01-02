import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import type { LanguageCode } from "../../data/languages";
import CloseIcon from "../../icons/CloseIcon";
import { AddTopicButton, CloseButton, Dialog, DiscardTopicButton, TopicActions } from "../TopicPage.styles";
import { createTopic, discardTopic, updateTopic, type Topic } from "../../api/topics";

type TopicDialogProps = {
  language: LanguageCode;
  topic?: Topic;
  onSaved: () => void;
  onClose: () => void;
};

const discardReasons = {
  reading: "To discard this topic, finish or discard its remaining readings.",
  card: "This topic still has linked cards.",
};

export default function TopicDialog({ language, topic, onSaved, onClose }: TopicDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const [title, setTitle] = useState(topic?.title ?? "");
  const [action, setAction] = useState<"edit" | "save" | "confirm" | "discard">("edit");
  const [error, setError] = useState("");

  const blocker = topic?.discardBlocker;
  const busy = action === "save" || action === "discard";
  const confirming = action === "confirm" || action === "discard";
  const heading = topic ? "Edit topic" : "Add new topic";
  const saveLabel = topic ? "Save changes" : "Add topic";

  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  useLayoutEffect(() => {
    if (confirming) cancelButton.current?.focus();
    else titleField.current?.focus();
  }, [confirming]);

  function cancel() {
    if (busy) return;
    if (confirming) setAction("edit");
    else onClose();
  }

  async function discard() {
    if (!topic || action !== "confirm" || blocker) return;
    setAction("discard");
    setError("");
    try {
      await discardTopic(topic.id);
      onSaved();
    } catch {
      setError("Could not discard this topic. Please try again.");
      setAction("edit");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action !== "edit" || !title.trim()) return;

    const fields = new FormData(event.currentTarget);
    setAction("save");
    setError("");
    try {
      const details = { title, description: String(fields.get("description") ?? "") };
      if (topic) {
        await updateTopic(topic.id, details);
      } else {
        await createTopic(language, details);
      }
      onSaved();
    } catch {
      setError("Could not save this topic. Check your connection and try again.");
      setAction("edit");
    }
  }

  return (
    <Dialog
      ref={dialog}
      aria-labelledby="topic-heading"
      aria-describedby={confirming ? "discard-warning" : undefined}
      onCancel={event => {
        event.preventDefault();
        cancel();
      }}
    >
      <CloseButton
        type="button"
        disabled={busy}
        onClick={cancel}
        aria-label={confirming ? "Cancel discard" : "Close topic form"}
      >
        <CloseIcon />
      </CloseButton>
      <h2 id="topic-heading">{confirming ? "Discard topic?" : heading}</h2>

      <form onSubmit={save} hidden={confirming}>
        <label htmlFor="topic-title">Title</label>
        <input
          ref={titleField}
          id="topic-title"
          name="title"
          required
          placeholder="e.g. Indoor climbing"
          value={title}
          onChange={event => setTitle(event.target.value)}
          readOnly={busy}
        />

        <label htmlFor="topic-description">Description <span>(optional)</span></label>
        <textarea
          id="topic-description"
          name="description"
          defaultValue={topic?.description ?? ""}
          rows={6}
          readOnly={busy}
          placeholder="Describe the situations and vocabulary you want to explore in readings and card examples."
        />

        {error && <p role="alert">{error}</p>}
        {blocker && <p id="discard-reason" role="status">{discardReasons[blocker]}</p>}
        <TopicActions>
          {topic && (
            <DiscardTopicButton
              type="button"
              disabled={busy || !!blocker}
              aria-describedby={blocker ? "discard-reason" : undefined}
              onClick={() => {
                setError("");
                setAction("confirm");
              }}
            >
              Discard topic
            </DiscardTopicButton>
          )}
          <AddTopicButton type="submit" disabled={!title.trim() || busy}>
            {action === "save" ? "Saving…" : saveLabel}
          </AddTopicButton>
        </TopicActions>
      </form>

      {confirming && topic && (
        <>
          <p id="discard-warning" role="status">
            This permanently deletes “{topic.title}” and its readings.
          </p>
          <TopicActions>
            <AddTopicButton ref={cancelButton} type="button" disabled={busy} onClick={cancel}>
              Cancel
            </AddTopicButton>
            <DiscardTopicButton type="button" disabled={busy} onClick={discard}>
              {busy ? "Discarding…" : "Discard topic"}
            </DiscardTopicButton>
          </TopicActions>
        </>
      )}
    </Dialog>
  );
}
