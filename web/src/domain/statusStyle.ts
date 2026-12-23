import type { ApplicationStatus } from "../api/types";

export const STATUS_COLOR: Record<ApplicationStatus, string> = {
  applied: "bg-status-applied",
  screening: "bg-status-screening",
  interview: "bg-status-interview",
  offer: "bg-status-offer",
  rejected: "bg-status-rejected",
};
