import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { ApiError } from "../api/client";
import { applicationsApi } from "../api/endpoints";
import { STATUSES, type Application, type ApplicationStatus, type JobType } from "../api/types";
import { Dialog } from "../components/Dialog";
import { JobTypeTag } from "../components/JobTypeTag";
import { NewApplicationForm } from "../components/NewApplicationForm";
import { STATUS_COLOR } from "../domain/statusStyle";
import { formatDate } from "../domain/format";
import { JOB_TYPE_COLORS, JOB_TYPE_LABELS, JOB_TYPES } from "../domain/jobTypes";
import { nextStatuses, STATUS_LABELS } from "../domain/status";

export function BoardPage() {
  const [adding, setAdding] = useState(false);
  const [typeFilter, setTypeFilter] = useState<JobType | null>(null);
  const applications = useQuery({ queryKey: ["applications"], queryFn: applicationsApi.list });

  if (applications.isPending) return <p className="text-muted">Loading your applications…</p>;
  if (applications.isError) return <p className="text-status-rejected">Couldn't load applications. Reload the page to try again.</p>;

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, [] as Application[]])) as Record<
    ApplicationStatus,
    Application[]
  >;
  const visible = typeFilter ? applications.data.filter((a) => a.jobType === typeFilter) : applications.data;
  for (const application of visible) byStatus[application.status].push(application);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Your applications</h1>
          <p className="text-sm text-muted">
            {applications.data.length === 0
              ? "Nothing tracked yet."
              : `${applications.data.length} tracked, ${applications.data.length - byStatus.applied.length} with a response.`}
          </p>
        </div>
        <button type="button" className="btn-accent" onClick={() => setAdding(true)}>
          Add application
        </button>
      </div>

      {applications.data.length > 0 && (
        <>
          <JobTypeFilter applications={applications.data} value={typeFilter} onChange={setTypeFilter} />
          {visible.length > 0 && <PipelineStrip byStatus={byStatus} total={visible.length} />}
        </>
      )}

      {applications.data.length === 0 ? (
        <div className="panel p-8 text-center">
          <p className="font-medium">Add the first job you applied to.</p>
          <p className="mt-1 text-sm text-muted">It starts in the Applied column; move it along as you hear back.</p>
          <button type="button" className="btn-accent mt-4" onClick={() => setAdding(true)}>
            Add application
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {STATUSES.map((status) => (
            <Column key={status} status={status} applications={byStatus[status]} />
          ))}
        </div>
      )}

      <Dialog open={adding} title="Add application" onClose={() => setAdding(false)}>
        <NewApplicationForm onCreated={() => setAdding(false)} />
      </Dialog>
    </div>
  );
}

/** Colour-coded chips that narrow the board to one kind of role. Only types in use are shown. */
function JobTypeFilter({
  applications,
  value,
  onChange,
}: {
  applications: Application[];
  value: JobType | null;
  onChange: (value: JobType | null) => void;
}) {
  const counts = new Map<JobType, number>();
  for (const a of applications) if (a.jobType) counts.set(a.jobType, (counts.get(a.jobType) ?? 0) + 1);
  const types = JOB_TYPES.filter((t) => counts.has(t));
  if (types.length === 0) return null;

  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
      active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:bg-paper"
    }`;

  return (
    <div role="group" aria-label="Filter by job type" className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={value === null} className={chip(value === null)} onClick={() => onChange(null)}>
        All types
      </button>
      {types.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={value === type}
          className={chip(value === type)}
          onClick={() => onChange(value === type ? null : type)}
        >
          <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: JOB_TYPE_COLORS[type] }} />
          {JOB_TYPE_LABELS[type]} <span className={value === type ? "text-white/70" : "text-muted"}>{counts.get(type)}</span>
        </button>
      ))}
    </div>
  );
}

/** One bar showing how the whole search is distributed across the pipeline. */
function PipelineStrip({ byStatus, total }: { byStatus: Record<ApplicationStatus, Application[]>; total: number }) {
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label="Applications by stage">
      {STATUSES.map((status) =>
        byStatus[status].length > 0 ? (
          <div
            key={status}
            className={STATUS_COLOR[status]}
            style={{ width: `${(byStatus[status].length / total) * 100}%` }}
            title={`${STATUS_LABELS[status]}: ${byStatus[status].length}`}
          />
        ) : null,
      )}
    </div>
  );
}

function Column({ status, applications }: { status: ApplicationStatus; applications: Application[] }) {
  return (
    <section aria-labelledby={`col-${status}`} className="flex flex-col gap-2">
      <header className="flex items-baseline justify-between border-t-4 pt-2" style={{ borderColor: `var(--color-status-${status})` }}>
        <h2 id={`col-${status}`} className="font-semibold">
          {STATUS_LABELS[status]}
        </h2>
        <span className="text-2xl font-semibold tabular-nums text-muted">{applications.length}</span>
      </header>
      {applications.length === 0 ? (
        <p className="rounded-md border border-dashed border-line px-3 py-4 text-center text-sm text-muted">Empty</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {applications.map((application) => (
            <li key={application.id}>
              <Card application={application} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Card({ application }: { application: Application }) {
  const queryClient = useQueryClient();
  const moves = nextStatuses(application.status);
  const move = useMutation({
    mutationFn: (status: ApplicationStatus) => applicationsApi.setStatus(application.id, status),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  return (
    <article
      className="panel space-y-2 border-l-4 p-3"
      style={{ borderLeftColor: application.jobType ? JOB_TYPE_COLORS[application.jobType] : undefined }}
    >
      <JobTypeTag jobType={application.jobType} />
      <div>
        <Link to={`/applications/${application.id}`} className="font-medium hover:underline">
          {application.roleTitle}
        </Link>
        <p className="text-sm text-muted">{application.companyName}</p>
      </div>
      <p className="text-xs text-muted">
        {application.appliedAt ? `Applied ${formatDate(application.appliedAt)}` : `Added ${formatDate(application.createdAt)}`}
        {application.cvVersion && `, CV ${application.cvVersion}`}
      </p>
      {moves.length > 0 && (
        <label className="block">
          <span className="sr-only">Move {application.roleTitle} to</span>
          <select
            className="input py-1 text-xs"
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
      {move.error && (
        <p role="alert" className="text-xs text-status-rejected">
          {move.error instanceof ApiError ? move.error.message : "Couldn't move it. Try again."}
        </p>
      )}
    </article>
  );
}
