import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useLogin, useMe } from "../auth/hooks";
import { AuthForm } from "../components/AuthForm";

export function LoginPage() {
  const { data: user } = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  if (user) return <Navigate to="/" replace />;

  return (
    <AuthForm
      title="Log in"
      submitLabel="Log in"
      passwordAutoComplete="current-password"
      isPending={login.isPending}
      error={login.error}
      onSubmit={(credentials) => login.mutate(credentials, { onSuccess: () => navigate(from, { replace: true }) })}
      footer={
        <>
          No account yet?{" "}
          <Link to="/signup" className="font-medium text-ink underline">
            Create one
          </Link>
        </>
      }
    />
  );
}
