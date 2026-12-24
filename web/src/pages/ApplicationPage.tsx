import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../api/client";
import { applicationsApi } from "../api/endpoints";
import type { ApplicationStatus } from "../api/types";
import { AiPanel } from "../components/application/AiPanel";
import { ContactsSection } from "../components/application/ContactsSection";
import { DetailsForm } from "../components/application/DetailsForm";
import { NotesSection } from "../components/application/NotesSection";
import { RemindersSection } from "../components/application/RemindersSection";
import { JobTypeTag } from "../components/JobTypeTag";
import { StatusBadge } from "../components/StatusBadge";
import { safeHref } from "../domain/format";
import { nextStatuses, STATUS_LABELS } from "../domain/status";

export function ApplicationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const application = useQuery({ queryKey: ["applications", id], queryFn: () => applicationsApi.get(id) });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["applications"] });
    queryClient.invalidateQueries({ queryKey: ["stats"] });
  };

  const move = useMutation({
    mutationFn: (status: ApplicationStatus) => applicationsApi.setStatus(id, status),
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: () => applicationsApi.remove(id),
    onSuccess: () => {
      refresh();
      navigate("/", { replace: true });
    },
  });

  if (application.isPending) return <p className="text-muted">Loading…</p>;
  if (application.isError) {
    const notFound = application.error instanceof ApiError && application.error.status === 404;
    return (
      <div className="space-y-2">
        <p className="text-status-rejected">{notFound ? "This application doesn't exist." : "Couldn't load this application."}</p>
        <Link to="/" className="text-sm underline">
          Back to the board
        </Link>
      </div>
    );
  }

  const app = application.data;
  const moves = nextStatuses(app.status);
  const href = safeHref(app.jobUrl);

  return (
    <div className="space-y-6">
      <Link to="/" className="text-sm text-muted hover:text-ink">
        ← Board
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <JobTypeTag jobType={app.jobType} />
          <h1 className="text-2xl font-semibold">{app.roleTitle}</h1>
          <p className="text-muted">
            {app.companyName}
            {href && (
              <>
                {", "}
                <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
                  job ad
                </a>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={app.status} />
          {moves.length > 0 && (
            <label>
              <span className="sr-only">Move to</span>
              <select
                className="input py-1.5"
                value=""
                disabled={move.isPending}
                onChange={(e) => move.mutate(e.target.value as ApplicationStatus)}
              >
                <option value="" disabled>
                  Move to…
                </option>
                {moves.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </header>
      {move.error instanceof ApiError && (
        <p role="alert" className="text-sm text-status-rejected">
          {move.error.message}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <AiPanel application={app} />
          <NotesSection applicationId={app.id} />
          <DetailsForm key={app.id} application={app} />
        </div>
        <div className="space-y-6">
          <RemindersSection applicationId={app.id} />
          <ContactsSection companyId={app.companyId} companyName={app.companyName ?? ""} />
          <section className="panel space-y-2 p-4">
            <h2 className="font-semibold">Delete application</h2>
            <p className="text-sm text-muted">Removes it with its notes, reminders and AI results. This can't be undone.</p>
            <button
              type="button"
              className="btn-danger"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(`Delete "${app.roleTitle}" at ${app.companyName}?`)) remove.mutate();
              }}
            >
              Delete application
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
