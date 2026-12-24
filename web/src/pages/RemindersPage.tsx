import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { remindersApi } from "../api/endpoints";
import type { Reminder } from "../api/types";
import { formatDate, todayIso } from "../domain/format";

export function RemindersPage() {
  const reminders = useQuery({ queryKey: ["reminders"], queryFn: remindersApi.listOpen });
  const today = todayIso();

  if (reminders.isPending) return <p className="text-muted">Loading…</p>;
  if (reminders.isError) return <p className="text-status-rejected">Couldn't load reminders. Reload to try again.</p>;

  const overdue = reminders.data.filter((r) => r.dueOn < today);
  const dueToday = reminders.data.filter((r) => r.dueOn === today);
  const upcoming = reminders.data.filter((r) => r.dueOn > today);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reminders</h1>
        <p className="text-sm text-muted">Follow-ups are added automatically when an application has been quiet for a while.</p>
      </div>
      {reminders.data.length === 0 ? (
        <p className="panel p-6 text-muted">Nothing to follow up on right now.</p>
      ) : (
        <>
          <Group title="Overdue" reminders={overdue} tone="text-status-rejected" />
          <Group title="Today" reminders={dueToday} tone="text-status-interview" />
          <Group title="Coming up" reminders={upcoming} tone="text-ink" />
        </>
      )}
    </div>
  );
}

function Group({ title, reminders, tone }: { title: string; reminders: Reminder[]; tone: string }) {
  const queryClient = useQueryClient();
  const done = useMutation({
    mutationFn: (id: number) => remindersApi.setDone(id, true),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["reminders"] }),
  });

  if (reminders.length === 0) return null;
  return (
    <section aria-labelledby={`group-${title}`}>
      <h2 id={`group-${title}`} className={`mb-2 font-semibold ${tone}`}>
        {title} <span className="font-normal text-muted">({reminders.length})</span>
      </h2>
      <ul className="panel divide-y divide-line">
        {reminders.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p>{r.message}</p>
              <p className="text-sm text-muted">
                {formatDate(r.dueOn)},{" "}
                <Link to={`/applications/${r.applicationId}`} className="underline">
                  {r.roleTitle} at {r.companyName}
                </Link>
              </p>
            </div>
            <button type="button" className="btn-quiet" disabled={done.isPending} onClick={() => done.mutate(r.id)}>
              Mark done
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
