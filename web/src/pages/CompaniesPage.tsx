import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import { applicationsApi, companiesApi } from "../api/endpoints";
import type { Company } from "../api/types";
import { Dialog } from "../components/Dialog";
import { Field, FormError, TextArea, TextInput } from "../components/forms";
import { fieldError, orNull } from "../domain/forms";
import { safeHref } from "../domain/format";

export function CompaniesPage() {
  const queryClient = useQueryClient();
  const companies = useQuery({ queryKey: ["companies"], queryFn: companiesApi.list });
  const applications = useQuery({ queryKey: ["applications"], queryFn: applicationsApi.list });
  const [editing, setEditing] = useState<Company | "new" | null>(null);

  const remove = useMutation({
    mutationFn: (id: number) => companiesApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["companies"] }),
  });

  const counts = new Map<number, number>();
  for (const a of applications.data ?? []) counts.set(a.companyId, (counts.get(a.companyId) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">Companies</h1>
        <button type="button" className="btn-accent" onClick={() => setEditing("new")}>
          Add company
        </button>
      </div>

      {remove.error && (
        <p role="alert" className="text-sm text-status-rejected">
          {remove.error instanceof ApiError ? remove.error.message : "Couldn't delete the company."}
        </p>
      )}

      {companies.isPending ? (
        <p className="text-muted">Loading…</p>
      ) : companies.data?.length === 0 ? (
        <p className="panel p-6 text-muted">No companies yet. They're also created when you add an application.</p>
      ) : (
        <ul className="panel divide-y divide-line">
          {companies.data?.map((company) => {
            const href = safeHref(company.website);
            const count = counts.get(company.id) ?? 0;
            return (
              <li key={company.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-medium">{company.name}</p>
                  <p className="text-sm text-muted">
                    {count === 1 ? "1 application" : `${count} applications`}
                    {href && (
                      <>
                        {", "}
                        <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
                          website
                        </a>
                      </>
                    )}
                  </p>
                  {company.notes && <p className="mt-1 text-sm">{company.notes}</p>}
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-quiet" onClick={() => setEditing(company)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete ${company.name} and its contacts?`)) remove.mutate(company.id);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={editing !== null} title={editing === "new" ? "Add company" : "Edit company"} onClose={() => setEditing(null)}>
        {editing !== null && (
          <CompanyForm company={editing === "new" ? null : editing} onSaved={() => setEditing(null)} />
        )}
      </Dialog>
    </div>
  );
}

function CompanyForm({ company, onSaved }: { company: Company | null; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(company?.name ?? "");
  const [website, setWebsite] = useState(company?.website ?? "");
  const [notes, setNotes] = useState(company?.notes ?? "");

  const save = useMutation({
    mutationFn: () => {
      const input = { name, website: orNull(website), notes: orNull(notes) };
      return company ? companiesApi.update(company.id, input) : companiesApi.create(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      onSaved();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormError error={save.error} />
      <Field label="Name" error={fieldError(save.error, "name")}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Website" error={fieldError(save.error, "website")}>
        <TextInput type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
      </Field>
      <Field label="Notes" error={fieldError(save.error, "notes")}>
        <TextArea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <button type="submit" className="btn-accent" disabled={save.isPending}>
          {company ? "Save changes" : "Add company"}
        </button>
      </div>
    </form>
  );
}
