import type { Application, Company } from "../api/types";

export const me = { id: 1, email: "dor@example.com" };

export const company: Company = {
  id: 1,
  name: "Monday.com",
  website: null,
  notes: null,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

export function application(overrides: Partial<Application> = {}): Application {
  return {
    id: 1,
    companyId: 1,
    companyName: "Monday.com",
    roleTitle: "Backend Developer",
    jobType: null,
    jobUrl: null,
    jobDescription: null,
    status: "applied",
    appliedAt: "2026-12-01",
    cvVersion: "v1",
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}
