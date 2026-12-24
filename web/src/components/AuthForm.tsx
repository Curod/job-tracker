import { useState, type FormEvent, type ReactNode } from "react";
import type { Credentials } from "../api/auth";
import { Field, FormError, TextInput } from "./forms";
import { fieldError } from "../domain/forms";

type AuthFormProps = {
  title: string;
  submitLabel: string;
  passwordAutoComplete: "current-password" | "new-password";
  passwordHint?: string;
  isPending: boolean;
  error: unknown;
  onSubmit: (credentials: Credentials) => void;
  footer: ReactNode;
};

export function AuthForm(props: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    props.onSubmit({ email, password });
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center text-sm font-semibold text-muted">Job Tracker</p>
        <form onSubmit={handleSubmit} noValidate className="panel space-y-4 p-6">
          <h1 className="text-xl font-semibold">{props.title}</h1>
          <FormError error={props.error} />
          <Field label="Email" error={fieldError(props.error, "email")}>
            <TextInput type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password" error={fieldError(props.error, "password")} hint={props.passwordHint}>
            <TextInput
              type="password"
              autoComplete={props.passwordAutoComplete}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <button type="submit" disabled={props.isPending} className="btn-primary w-full">
            {props.isPending ? "Please wait…" : props.submitLabel}
          </button>
          <p className="text-sm text-muted">{props.footer}</p>
        </form>
      </div>
    </main>
  );
}
