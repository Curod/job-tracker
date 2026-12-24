import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applicationsApi } from "../../api/endpoints";
import type { Application, ApplicationInput } from "../../api/types";
import { JobTypeSelect } from "../JobTypeTag";
import { Field, FormError, TextArea, TextInput } from "../forms";
import { fieldError, orNull } from "../../domain/forms";

export function DetailsForm({ application }: { application: Application }) {
  const queryClient = useQueryClient();
  const [roleTitle, setRoleTitle] = useState(application.roleTitle);
  const [jobType, setJobType] = useState<string>(application.jobType ?? "");
  const [jobUrl, setJobUrl] = useState(application.jobUrl ?? "");
  const [appliedAt, setAppliedAt] = useState(application.appliedAt ?? "");
  const [cvVersion, setCvVersion] = useState(application.cvVersion ?? "");
  const [jobDescription, setJobDescription] = useState(application.jobDescription ?? "");

  const save = useMutation({
    mutationFn: () =>
      applicationsApi.update(application.id, {
        roleTitle,
        jobType: (jobType || null) as ApplicationInput["jobType"],
        jobUrl: orNull(jobUrl),
        appliedAt: orNull(appliedAt),
        cvVersion: orNull(cvVersion),
        jobDescription: orNull(jobDescription),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section className="panel p-4">
      <h2 className="mb-4 font-semibold">Details</h2>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormError error={save.error} />
        <Field label="Role" error={fieldError(save.error, "roleTitle")}>
          <TextInput value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
        </Field>
        <Field label="Job type" error={fieldError(save.error, "jobType")}>
          <JobTypeSelect value={jobType} onChange={setJobType} />
        </Field>
        <Field label="Link to the job ad" error={fieldError(save.error, "jobUrl")}>
          <TextInput type="url" value={jobUrl} onChange={(e) => setJobUrl(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Applied on" error={fieldError(save.error, "appliedAt")}>
            <TextInput type="date" value={appliedAt} onChange={(e) => setAppliedAt(e.target.value)} />
          </Field>
          <Field label="CV version" error={fieldError(save.error, "cvVersion")}>
            <TextInput value={cvVersion} onChange={(e) => setCvVersion(e.target.value)} />
          </Field>
        </div>
        <Field label="Job description" error={fieldError(save.error, "jobDescription")} hint="The AI tools read this.">
          <TextArea rows={8} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} />
        </Field>
        <div className="flex items-center justify-end gap-3">
          {save.isSuccess && !save.isPending && <span className="text-sm text-status-offer">Saved</span>}
          <button type="submit" className="btn-primary" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save details"}
          </button>
        </div>
      </form>
    </section>
  );
}
