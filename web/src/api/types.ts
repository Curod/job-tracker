// Shapes returned by the API. Dates arrive as ISO strings in JSON.

export const STATUSES = ["applied", "screening", "interview", "offer", "rejected"] as const;
export type ApplicationStatus = (typeof STATUSES)[number];

export type JobType =
  | "software_engineering"
  | "product_management"
  | "data"
  | "design"
  | "devops"
  | "qa"
  | "other";

export type User = { id: number; email: string };

export type Company = {
  id: number;
  name: string;
  website: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Application = {
  id: number;
  companyId: number;
  companyName?: string;
  roleTitle: string;
  jobType: JobType | null;
  jobUrl: string | null;
  jobDescription: string | null;
  status: ApplicationStatus;
  appliedAt: string | null;
  cvVersion: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApplicationInput = {
  companyId: number;
  roleTitle: string;
  jobType?: JobType | null;
  jobUrl?: string | null;
  jobDescription?: string | null;
  appliedAt?: string | null;
  cvVersion?: string | null;
};

export type Note = { id: number; applicationId: number; body: string; createdAt: string };

export type Contact = {
  id: number;
  companyId: number;
  name: string;
  role: string | null;
  email: string | null;
  linkedinUrl: string | null;
  notes: string | null;
};

export type ContactInput = Omit<Contact, "id" | "companyId">;

export type Reminder = {
  id: number;
  applicationId: number;
  dueOn: string;
  message: string;
  source: "manual" | "auto";
  doneAt: string | null;
  createdAt: string;
  roleTitle?: string;
  companyName?: string;
};

export type Stats = {
  total: number;
  responseRate: number | null;
  byStatus: Record<ApplicationStatus, number>;
  byCvVersion: { cvVersion: string | null; total: number; responded: number; responseRate: number }[];
};

export type Profile = { email: string; cvText: string | null };

export type AnalysisKind = "fit_analysis" | "cv_tailor" | "interview_prep";

export type FitAnalysis = {
  score: number;
  summary: string;
  matches: { requirement: string; evidence: string }[];
  gaps: { requirement: string; suggestion: string }[];
};

export type CvTailor = {
  summary: string;
  bulletSuggestions: { suggested: string; reason: string }[];
  keywords: string[];
};

export type InterviewQuestion = { question: string; why: string; tips: string };

export type InterviewPrep = {
  technicalQuestions: InterviewQuestion[];
  behavioralQuestions: InterviewQuestion[];
  questionsToAsk: string[];
};

export type ParsedJob = {
  roleTitle: string | null;
  jobType: JobType;
  companyName: string | null;
  location: string | null;
  seniority: string | null;
  skills: string[];
  summary: string;
};

export type Analysis = {
  id: number;
  applicationId: number;
  kind: AnalysisKind;
  model: string;
  createdAt: string;
  result: FitAnalysis | CvTailor | InterviewPrep;
};
