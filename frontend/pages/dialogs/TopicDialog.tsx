import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import CloseIcon from "../../icons/CloseIcon";
import { AddTopicButton, CloseButton, Dialog } from "../TopicPage.styles";
import { saveTopic, type Topic } from "../../api/topics";

type TopicDialogProps = {
  topic?: Topic;
  onSaved: () => void;
  onClose: () => void;
};

export default function TopicDialog({ topic, onSaved, onClose }: TopicDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(topic?.title ?? "");
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    titleField.current?.focus();
    return () => modal.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !title.trim()) return;

    const fields = new FormData(event.currentTarget);
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      await saveTopic(title, String(fields.get("description") ?? ""), topic?.id);
      onSaved();
    } catch {
      setError("Could not save this topic. Check your connection and try again.");
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      ref={dialog}
      aria-labelledby="topic-heading"
      onCancel={event => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <form onSubmit={submit}>
        <CloseButton
          type="button"
          disabled={saving}
          onClick={onClose}
          aria-label="Close topic form"
        >
          <CloseIcon />
        </CloseButton>
        <h2 id="topic-heading">{topic ? "Edit topic" : "Add new topic"}</h2>

        <label htmlFor="topic-title">Title</label>
        <input
          ref={titleField}
          id="topic-title"
          name="title"
          required
          placeholder="e.g. Indoor climbing"
          value={title}
          onChange={event => setTitle(event.target.value)}
          readOnly={saving}
        />

        <label htmlFor="topic-description">Description <span>(optional)</span></label>
        <textarea
          id="topic-description"
          name="description"
          defaultValue={topic?.description ?? ""}
          rows={6}
          readOnly={saving}
          placeholder="Describe the situations and vocabulary you want to explore in readings and card examples."
        />

        {error && <p role="alert">{error}</p>}
        <AddTopicButton type="submit" disabled={!title.trim() || saving}>
          {saving ? "Saving…" : topic ? "Save changes" : "Add topic"}
        </AddTopicButton>
      </form>
    </Dialog>
  );
}
