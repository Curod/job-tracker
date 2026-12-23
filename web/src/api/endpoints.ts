import { api } from "./client";
import type {
  Analysis,
  AnalysisKind,
  Application,
  ApplicationInput,
  ApplicationStatus,
  Company,
  Contact,
  ContactInput,
  Note,
  ParsedJob,
  Profile,
  Reminder,
  Stats,
} from "./types";

// One small function per API call. Pages never build URLs or JSON bodies themselves.

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const companiesApi = {
  list: () => api<Company[]>("/companies"),
  create: (input: Partial<Company>) => api<Company>("/companies", json("POST", input)),
  update: (id: number, input: Partial<Company>) => api<Company>(`/companies/${id}`, json("PATCH", input)),
  remove: (id: number) => api<void>(`/companies/${id}`, json("DELETE")),
};

export const applicationsApi = {
  list: () => api<Application[]>("/applications"),
  get: (id: number) => api<Application>(`/applications/${id}`),
  create: (input: ApplicationInput) => api<Application>("/applications", json("POST", input)),
  update: (id: number, input: Partial<ApplicationInput>) =>
    api<Application>(`/applications/${id}`, json("PATCH", input)),
  setStatus: (id: number, status: ApplicationStatus) =>
    api<Application>(`/applications/${id}/status`, json("PATCH", { status })),
  remove: (id: number) => api<void>(`/applications/${id}`, json("DELETE")),
};

export const notesApi = {
  list: (applicationId: number) => api<Note[]>(`/applications/${applicationId}/notes`),
  create: (applicationId: number, body: string) =>
    api<Note>(`/applications/${applicationId}/notes`, json("POST", { body })),
  remove: (id: number) => api<void>(`/notes/${id}`, json("DELETE")),
};

export const contactsApi = {
  list: (companyId: number) => api<Contact[]>(`/companies/${companyId}/contacts`),
  create: (companyId: number, input: Partial<ContactInput>) =>
    api<Contact>(`/companies/${companyId}/contacts`, json("POST", input)),
  remove: (id: number) => api<void>(`/contacts/${id}`, json("DELETE")),
};

export const remindersApi = {
  listOpen: () => api<Reminder[]>("/reminders"),
  listForApplication: (applicationId: number) => api<Reminder[]>(`/applications/${applicationId}/reminders`),
  create: (applicationId: number, input: { dueOn: string; message: string }) =>
    api<Reminder>(`/applications/${applicationId}/reminders`, json("POST", input)),
  setDone: (id: number, done: boolean) => api<Reminder>(`/reminders/${id}`, json("PATCH", { done })),
  remove: (id: number) => api<void>(`/reminders/${id}`, json("DELETE")),
};

export const aiApi = {
  status: () => api<{ enabled: boolean; model: string | null }>("/ai/status"),
  parseJob: (text: string) => api<{ result: ParsedJob; model: string }>("/ai/parse-job", json("POST", { text })),
  latest: (applicationId: number) => api<Analysis[]>(`/applications/${applicationId}/ai`),
  run: (applicationId: number, kind: AnalysisKind) =>
    api<Analysis>(`/applications/${applicationId}/ai/${kind}`, json("POST")),
};

export const profileApi = {
  get: () => api<Profile>("/profile"),
  saveCv: (cvText: string | null) => api<Profile>("/profile/cv", json("PUT", { cvText })),
};

export const statsApi = {
  get: () => api<Stats>("/stats"),
};
