import { useLayoutEffect, useRef, useState } from "react";
import { requestReadings, type ReadingRequest, type ReadingScope } from "../../api/readings";
import { levels } from "../../data/levels";
import { useInventory, useReadingConnection } from "../../hooks/useReadings";
import CloseIcon from "../../icons/CloseIcon";
import { AddTopicButton, CloseButton, Dialog } from "../TopicPage.styles";
import { InventoryTable, RequestActions } from "./PrepareReadingsDialog.styles";

type PrepareReadingsProps = ReadingScope & {
  onClose: () => void;
};

export default function PrepareReadingsDialog({ language, topicId, onClose }: PrepareReadingsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data: inventory, failed } = useInventory({ topicId, language });
  const { data: connection, failed: connectionFailed } = useReadingConnection();
  const [requests, setRequests] = useState<ReadingRequest[]>([]);
  const [status, setStatus] = useState<"editing" | "saving" | "retry">("editing");
  const saving = status === "saving";

  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  async function submit() {
    if (saving || !requests.length) return;
    setStatus("saving");
    try {
      await requestReadings({ topicId, language }, requests);
      onClose();
    } catch {
      setStatus("retry");
    }
  }

  const error = failed ? "Could not load the counts. Close this window and try again."
    : status === "retry" ? "Could not confirm the request. Try again to submit the same readings safely." : "";

  return (
    <Dialog
      ref={dialog}
      aria-labelledby="prepare-heading"
      onCancel={event => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <CloseButton type="button" disabled={saving} onClick={onClose} aria-label="Close Prepare new readings">
        <CloseIcon />
      </CloseButton>
      <h2 id="prepare-heading">Prepare new readings</h2>
      <p>Choose how many readings to queue at each level.</p>
      {connectionFailed && <p role="status">Could not check the ChatGPT Work connection.</p>}
      {connection && !connection.connected && (
        <p role="status">Requests will wait in the queue until you subscribe to readings.requested in ChatGPT Work.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {!inventory && !error && <p role="status">Loading reading counts…</p>}
      {inventory && (
        <>
          <InventoryTable aria-label="Readings by level">
            <thead>
              <tr><td />{levels.map(level => <th scope="col" key={level}>{level}</th>)}</tr>
            </thead>
            <tbody>
              {(["available", "generating"] as const).map(row => (
                <tr key={row}>
                  <th scope="row">{row === "available" ? "Available" : "Generating"}</th>
                  {levels.map(level => {
                    const count = inventory.find(item => item.level === level)?.[row] ?? 0;
                    return <td key={level} data-empty={!count}>{count}</td>;
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td />
                {levels.map(level => {
                  const count = requests.filter(item => item.level === level).length;
                  return (
                    <td key={level}>
                      <button
                        type="button"
                        aria-label={`Add one ${level} reading, ${count} requested`}
                        disabled={status !== "editing"}
                        onClick={() => {
                          const reading = { id: crypto.randomUUID(), level };
                          setRequests(current => [...current, reading]);
                        }}
                      >
                        +{count || ""}
                      </button>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </InventoryTable>
          <RequestActions>
            {status === "editing" && requests.length > 0 && (
              <button type="button" onClick={() => setRequests([])}>
                Clear new requests
              </button>
            )}
            <AddTopicButton type="button" disabled={saving || !requests.length} onClick={submit}>
              {saving ? "Submitting…" : status === "retry" ? "Try again" : requests.length === 0 ? "Generate readings"
                : requests.length === 1 ? "Generate 1 reading" : `Generate ${requests.length} readings`}
            </AddTopicButton>
          </RequestActions>
        </>
      )}
    </Dialog>
  );
}
