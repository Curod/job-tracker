import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/client";
import type { ApplicationInput } from "../api/types";
import { aiApi, applicationsApi, companiesApi } from "../api/endpoints";
import { todayIso } from "../domain/format";
import { Field, FormError, TextArea, TextInput } from "./forms";
import { JobTypeSelect } from "./JobTypeTag";
import { fieldError, orNull } from "../domain/forms";

const NEW_COMPANY = "new";

export function NewApplicationForm({ onCreated }: { onCreated: () => void }) {
  const queryClient = useQueryClient();
  const companies = useQuery({ queryKey: ["companies"], queryFn: companiesApi.list });
  const applications = useQuery({ queryKey: ["applications"], queryFn: applicationsApi.list });
  const aiStatus = useQuery({ queryKey: ["ai-status"], queryFn: aiApi.status, staleTime: 60_000 });

  const [companyChoice, setCompanyChoice] = useState<string>("");
  const [newCompanyName, setNewCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobType, setJobType] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [appliedAt, setAppliedAt] = useState(todayIso());
  const [cvVersion, setCvVersion] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  const companyList = companies.data ?? [];
  const selected = companyChoice || (companyList.length > 0 ? String(companyList[0]!.id) : NEW_COMPANY);
  const cvVersions = [...new Set((applications.data ?? []).map((a) => a.cvVersion).filter(Boolean))] as string[];

  const create = useMutation({
    mutationFn: async () => {
      // Check required fields first, so a failed save never leaves a new company behind.
      const issues = [];
      if (!roleTitle.trim()) issues.push({ path: "roleTitle", message: "Enter the role" });
      if (selected === NEW_COMPANY && !newCompanyName.trim()) issues.push({ path: "name", message: "Enter the company name" });
      if (issues.length > 0) throw new ApiError(400, "Validation failed", issues);

      let companyId = Number(selected);
      if (selected === NEW_COMPANY) {
        const company = await companiesApi.create({ name: newCompanyName });
        companyId = company.id;
      }
      return applicationsApi.create({
        companyId,
        roleTitle,
        jobType: (jobType || null) as ApplicationInput["jobType"],
        jobUrl: orNull(jobUrl),
        appliedAt: orNull(appliedAt),
        cvVersion: orNull(cvVersion),
        jobDescription: orNull(jobDescription),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      onCreated();
    },
  });

  const parse = useMutation({
    mutationFn: () => aiApi.parseJob(jobDescription),
    onSuccess: ({ result }) => {
      if (result.roleTitle) setRoleTitle(result.roleTitle);
      if (result.jobType) setJobType(result.jobType);
      if (result.companyName) {
        const match = companyList.find((c) => c.name.toLowerCase() === result.companyName!.toLowerCase());
        if (match) setCompanyChoice(String(match.id));
        else {
          setCompanyChoice(NEW_COMPANY);
          setNewCompanyName(result.companyName);
        }
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <FormError error={create.error} />

      <Field
        label="Job ad"
        hint={aiStatus.data?.enabled ? "Paste the ad, then fill in the role and company with AI." : "Optional. Saved for interview prep."}
      >
        <TextArea rows={4} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} />
      </Field>
      {aiStatus.data?.enabled && (
        <div className="space-y-1">
          <button
            type="button"
            className="btn-quiet"
            disabled={parse.isPending || jobDescription.trim().length < 20}
            onClick={() => parse.mutate()}
          >
            {parse.isPending ? "Reading the ad…" : "Fill in with AI"}
          </button>
          <FormError error={parse.error} />
        </div>
      )}

      <Field label="Company">
        <select className="input" value={selected} onChange={(e) => setCompanyChoice(e.target.value)}>
          {companyList.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
          <option value={NEW_COMPANY}>New company…</option>
        </select>
      </Field>
      {selected === NEW_COMPANY && (
        <Field label="Company name" error={fieldError(create.error, "name")}>
          <TextInput value={newCompanyName} onChange={(e) => setNewCompanyName(e.target.value)} />
        </Field>
      )}

      <Field label="Role" error={fieldError(create.error, "roleTitle")}>
        <TextInput value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="Backend Developer" />
      </Field>
      <Field label="Job type" error={fieldError(create.error, "jobType")} hint="Colours the card on the board.">
        <JobTypeSelect value={jobType} onChange={setJobType} />
      </Field>
      <Field label="Link to the job ad" error={fieldError(create.error, "jobUrl")}>
        <TextInput type="url" value={jobUrl} onChange={(e) => setJobUrl(e.target.value)} placeholder="https://" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Applied on" error={fieldError(create.error, "appliedAt")}>
          <TextInput type="date" value={appliedAt} onChange={(e) => setAppliedAt(e.target.value)} />
        </Field>
        <Field label="CV version" error={fieldError(create.error, "cvVersion")} hint="Compare response rates on Stats.">
          <TextInput list="cv-versions" value={cvVersion} onChange={(e) => setCvVersion(e.target.value)} placeholder="v1-backend" />
        </Field>
      </div>
      <datalist id="cv-versions">
        {cvVersions.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>

      <div className="flex justify-end">
        <button type="submit" className="btn-accent" disabled={create.isPending}>
          {create.isPending ? "Saving…" : "Save application"}
        </button>
      </div>
    </form>
  );
}
