import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notesApi } from "../../api/endpoints";
import { formatDate } from "../../domain/format";
import { FormError, TextArea } from "../forms";
import { fieldError } from "../../domain/forms";

export function NotesSection({ applicationId }: { applicationId: number }) {
  const queryClient = useQueryClient();
  const queryKey = ["notes", applicationId];
  const notes = useQuery({ queryKey, queryFn: () => notesApi.list(applicationId) });
  const [body, setBody] = useState("");

  const add = useMutation({
    mutationFn: () => notesApi.create(applicationId, body),
    onSuccess: () => {
      setBody("");
      queryClient.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => notesApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <section className="panel p-4">
      <h2 className="mb-4 font-semibold">Notes</h2>
      <form onSubmit={handleSubmit} noValidate className="mb-4 space-y-2">
        <label className="block">
          <span className="sr-only">New note</span>
          <TextArea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Phone screen went well, technical interview next week." />
        </label>
        {fieldError(add.error, "body") ? (
          <p className="text-sm text-status-rejected">{fieldError(add.error, "body")}</p>
        ) : (
          <FormError error={add.error} />
        )}
        <button type="submit" className="btn-quiet" disabled={add.isPending}>
          Add note
        </button>
      </form>
      {notes.data?.length === 0 && <p className="text-sm text-muted">No notes yet. Log calls, interviews and what was said.</p>}
      <ol className="space-y-3">
        {notes.data?.map((note) => (
          <li key={note.id} className="border-l-2 border-line pl-3">
            <p className="text-xs text-muted">{formatDate(note.createdAt)}</p>
            <p className="whitespace-pre-wrap text-sm">{note.body}</p>
            <button
              type="button"
              className="text-xs text-muted hover:text-status-rejected"
              onClick={() => remove.mutate(note.id)}
              aria-label={`Delete note from ${formatDate(note.createdAt)}`}
            >
              Delete
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
