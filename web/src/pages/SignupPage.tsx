import { Link, Navigate, useNavigate } from "react-router";
import { useMe, useSignup } from "../auth/hooks";
import { AuthForm } from "../components/AuthForm";

export function SignupPage() {
  const { data: user } = useMe();
  const signup = useSignup();
  const navigate = useNavigate();

  if (user) return <Navigate to="/" replace />;

  return (
    <AuthForm
      title="Create an account"
      submitLabel="Create account"
      passwordAutoComplete="new-password"
      passwordHint="At least 8 characters."
      isPending={signup.isPending}
      error={signup.error}
      onSubmit={(credentials) => signup.mutate(credentials, { onSuccess: () => navigate("/", { replace: true }) })}
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-ink underline">
            Log in
          </Link>
        </>
      }
    />
  );
}
