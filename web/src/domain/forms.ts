import { ApiError } from "../api/client";

/** Finds the API's validation message for one field, e.g. path "roleTitle". */
export function fieldError(error: unknown, path: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  return error.issues.find((issue) => issue.path === path)?.message;
}

/** A message for errors that don't belong to a single field. */
export function generalError(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.issues.length > 0) return "Some fields need fixing.";
    return error.message;
  }
  return "Something went wrong. Check your connection and try again.";
}

/** Empty strings from inputs become null, so optional fields are cleared rather than set to "". */
export function orNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
