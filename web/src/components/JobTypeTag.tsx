import type { JobType } from "../api/types";
import { JOB_TYPE_COLORS, JOB_TYPE_LABELS } from "../domain/jobTypes";

export function JobTypeTag({ jobType }: { jobType: JobType | null }) {
  if (!jobType) return null;
  const color = JOB_TYPE_COLORS[jobType];
  return (
    <span
      className="inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium"
      style={{ color, backgroundColor: `${color}1a` }}
    >
      {JOB_TYPE_LABELS[jobType]}
    </span>
  );
}

export function JobTypeSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Not set</option>
      {(Object.keys(JOB_TYPE_LABELS) as JobType[]).map((type) => (
        <option key={type} value={type}>
          {JOB_TYPE_LABELS[type]}
        </option>
      ))}
    </select>
  );
}
