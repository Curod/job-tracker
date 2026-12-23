import type { ApplicationStatus } from "../api/types";
import { STATUS_LABELS } from "../domain/status";
import { STATUS_COLOR } from "../domain/statusStyle";

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
      <span aria-hidden className={`h-2 w-2 rounded-full ${STATUS_COLOR[status]}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}
