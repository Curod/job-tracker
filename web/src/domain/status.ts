import type { ApplicationStatus } from "../api/types";

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

const stageOrder: Record<ApplicationStatus, number> = {
  applied: 0,
  screening: 1,
  interview: 2,
  offer: 3,
  rejected: 4,
};

/**
 * Mirrors canTransition in the API (api/src/domain/status.ts) so the board only offers valid moves.
 * The API stays the authority: it re-checks every move and answers 409 if this copy ever drifts.
 */
export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  if (from === to) return false;
  if (from === "offer" || from === "rejected") return false;
  if (to === "rejected") return true;
  return stageOrder[to] > stageOrder[from];
}

export function nextStatuses(from: ApplicationStatus): ApplicationStatus[] {
  return (Object.keys(stageOrder) as ApplicationStatus[]).filter((to) => canTransition(from, to));
}
