import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "./hooks";

/** Sends logged-out visitors to /login. User experience only: the API enforces access itself. */
export function RequireAuth() {
  const { data: user, isPending, isError } = useMe();
  const location = useLocation();

  if (isPending) return <p className="p-8 text-muted">Loading…</p>;
  if (isError) return <p className="p-8 text-status-rejected">Can't reach the server. Check that the API is running, then reload.</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return <Outlet />;
}
