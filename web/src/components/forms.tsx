import { cloneElement, useId, type InputHTMLAttributes, type ReactElement, type ReactNode, type TextareaHTMLAttributes } from "react";
import { generalError } from "../domain/forms";

export function FormError({ error }: { error: unknown }) {
  const message = generalError(error);
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md bg-status-rejected/10 px-3 py-2 text-sm text-status-rejected">
      {message}
    </p>
  );
}

type FieldProps = { label: string; error?: string; hint?: ReactNode; children: ReactElement<InputLikeProps> };
type InputLikeProps = { "aria-describedby"?: string; "aria-invalid"?: boolean };

/**
 * A labelled form field. The error or hint sits outside the <label>, so the input's accessible
 * name is just the label, and is linked to the input with aria-describedby for screen readers.
 */
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const message = error ?? hint;
  const input = cloneElement(children, {
    "aria-describedby": message ? id : undefined,
    "aria-invalid": error ? true : undefined,
  });

  return (
    <div className="space-y-1">
      <label className="block space-y-1">
        <span className="text-sm font-medium">{label}</span>
        {input}
      </label>
      {message && (
        <p id={id} className={`text-sm ${error ? "text-status-rejected" : "text-muted"}`}>
          {message}
        </p>
      )}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ""}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`input ${props.className ?? ""}`} />;
}
