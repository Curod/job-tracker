import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { contactsApi } from "../../api/endpoints";
import { safeHref } from "../../domain/format";
import { Field, FormError, TextInput } from "../forms";
import { fieldError, orNull } from "../../domain/forms";

export function ContactsSection({ companyId, companyName }: { companyId: number; companyName: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["contacts", companyId];
  const contacts = useQuery({ queryKey, queryFn: () => contactsApi.list(companyId) });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");

  const add = useMutation({
    mutationFn: () =>
      contactsApi.create(companyId, { name, role: orNull(role), email: orNull(email), linkedinUrl: orNull(linkedinUrl) }),
    onSuccess: () => {
      setName("");
      setRole("");
      setEmail("");
      setLinkedinUrl("");
      setAdding(false);
      queryClient.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => contactsApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <section className="panel p-4">
      <h2 className="mb-1 font-semibold">People at {companyName}</h2>
      <p className="mb-4 text-sm text-muted">Shared by every application at this company.</p>
      <ul className="mb-4 space-y-3">
        {contacts.data?.length === 0 && <li className="text-sm text-muted">No contacts yet.</li>}
        {contacts.data?.map((contact) => {
          const linkedin = safeHref(contact.linkedinUrl);
          return (
            <li key={contact.id} className="text-sm">
              <p className="font-medium">
                {contact.name}
                {contact.role && <span className="font-normal text-muted">, {contact.role}</span>}
              </p>
              <p className="flex flex-wrap gap-x-3 text-muted">
                {contact.email && (
                  <a href={`mailto:${contact.email}`} className="underline">
                    {contact.email}
                  </a>
                )}
                {linkedin && (
                  <a href={linkedin} target="_blank" rel="noopener noreferrer" className="underline">
                    LinkedIn
                  </a>
                )}
                <button type="button" className="hover:text-status-rejected" onClick={() => remove.mutate(contact.id)}>
                  Remove
                </button>
              </p>
            </li>
          );
        })}
      </ul>
      {adding ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <FormError error={add.error} />
          <Field label="Name" error={fieldError(add.error, "name")}>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Role" error={fieldError(add.error, "role")}>
            <TextInput value={role} onChange={(e) => setRole(e.target.value)} placeholder="Recruiter" />
          </Field>
          <Field label="Email" error={fieldError(add.error, "email")}>
            <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="LinkedIn" error={fieldError(add.error, "linkedinUrl")}>
            <TextInput type="url" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://www.linkedin.com/in/…" />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={add.isPending}>
              Save contact
            </button>
            <button type="button" className="btn-quiet" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn-quiet" onClick={() => setAdding(true)}>
          Add contact
        </button>
      )}
    </section>
  );
}
