import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { profileApi } from "../api/endpoints";
import type { Profile } from "../api/types";
import { Field, FormError, TextArea } from "../components/forms";
import { fieldError } from "../domain/forms";

export function ProfilePage() {
  const profile = useQuery({ queryKey: ["profile"], queryFn: profileApi.get });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-sm text-muted">{profile.data?.email}</p>
      </div>
      {profile.isPending ? <p className="text-muted">Loading…</p> : profile.data && <CvForm profile={profile.data} />}
    </div>
  );
}

function CvForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const [cvText, setCvText] = useState(profile.cvText ?? "");
  const save = useMutation({
    mutationFn: () => profileApi.saveCv(cvText),
    onSuccess: (saved) => queryClient.setQueryData(["profile"], saved),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="panel space-y-4 p-4">
      <h2 className="font-semibold">Your CV</h2>
      <FormError error={save.error} />
      <Field
        label="CV as plain text"
        error={fieldError(save.error, "cvText")}
        hint="Paste the text of your CV. The fit analysis and CV suggestions compare it with each job description."
      >
        <TextArea rows={18} value={cvText} onChange={(e) => setCvText(e.target.value)} />
      </Field>
      <div className="flex items-center justify-end gap-3">
        {save.isSuccess && !save.isPending && <span className="text-sm text-status-offer">Saved</span>}
        <button type="submit" className="btn-primary" disabled={save.isPending}>
          Save CV
        </button>
      </div>
    </form>
  );
}
