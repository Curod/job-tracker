import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { remindersApi } from "../../api/endpoints";
import { formatDate, todayIso } from "../../domain/format";
import { TextInput } from "../forms";
import { fieldError } from "../../domain/forms";

export function RemindersSection({ applicationId }: { applicationId: number }) {
  const queryClient = useQueryClient();
  const queryKey = ["reminders", "application", applicationId];
  const reminders = useQuery({ queryKey, queryFn: () => remindersApi.listForApplication(applicationId) });
  const [dueOn, setDueOn] = useState(todayIso());
  const [message, setMessage] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["reminders"] });
  const add = useMutation({
    mutationFn: () => remindersApi.create(applicationId, { dueOn, message }),
    onSuccess: () => {
      setMessage("");
      refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => remindersApi.setDone(id, done),
    onSuccess: refresh,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <section className="panel p-4">
      <h2 className="mb-4 font-semibold">Reminders</h2>
      <ul className="mb-4 space-y-2">
        {reminders.data?.length === 0 && <li className="text-sm text-muted">No reminders. Follow-ups are added automatically when an application goes quiet.</li>}
        {reminders.data?.map((reminder) => (
          <li key={reminder.id} className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={reminder.doneAt !== null}
              onChange={(e) => toggle.mutate({ id: reminder.id, done: e.target.checked })}
              aria-label={`Done: ${reminder.message}`}
            />
            <span className={reminder.doneAt ? "text-muted line-through" : ""}>
              <span className="block">{reminder.message}</span>
              <span className="text-xs text-muted">
                {formatDate(reminder.dueOn)}
                {reminder.source === "auto" && ", added automatically"}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <form onSubmit={handleSubmit} noValidate className="space-y-2">
        <div className="flex gap-2">
          <label className="w-40 shrink-0">
            <span className="sr-only">Due on</span>
            <TextInput type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
          </label>
          <label className="grow">
            <span className="sr-only">Reminder</span>
            <TextInput value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Email the recruiter" />
          </label>
        </div>
        {(fieldError(add.error, "message") || fieldError(add.error, "dueOn")) && (
          <p className="text-sm text-status-rejected">Enter a date and what to do.</p>
        )}
        <button type="submit" className="btn-quiet" disabled={add.isPending}>
          Add reminder
        </button>
      </form>
    </section>
  );
}
