import type { JobType } from "../api/types";

export const JOB_TYPES = [
  "software_engineering",
  "product_management",
  "data",
  "design",
  "devops",
  "qa",
  "other",
] as const satisfies readonly JobType[];

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  software_engineering: "Software engineering",
  product_management: "Product management",
  data: "Data",
  design: "Design",
  devops: "DevOps & IT",
  qa: "QA",
  other: "Other",
};

/**
 * One colour per kind of role. Deliberately different hues from the status colours
 * (grey, blue, amber, green, red), so "what kind of job" and "where it stands" never look alike.
 */
export const JOB_TYPE_COLORS: Record<JobType, string> = {
  software_engineering: "#6b4fbb",
  product_management: "#b8327a",
  data: "#0e7c86",
  design: "#d4562b",
  devops: "#8a5a35",
  qa: "#6b7d1f",
  other: "#8a8f98",
};
