import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import type { Application } from "../api/types";
import { application, company, me } from "./fixtures";
import { renderApp } from "./render";
import { server } from "./server";

let applications: Application[];

beforeEach(() => {
  applications = [
    application({ id: 1, roleTitle: "Backend Developer", status: "applied", jobType: "software_engineering" }),
    application({ id: 2, roleTitle: "Platform Engineer", status: "interview", jobType: "devops" }),
    application({ id: 3, roleTitle: "Data Engineer", status: "rejected", jobType: "data" }),
  ];
  server.use(
    http.get("/api/auth/me", () => HttpResponse.json(me)),
    http.get("/api/applications", () => HttpResponse.json(applications)),
    http.get("/api/companies", () => HttpResponse.json([company])),
  );
});

function column(name: string) {
  return screen.getByRole("region", { name });
}

describe("board", () => {
  it("shows each application in its status column", async () => {
    renderApp("/");
    await screen.findByText("Backend Developer");

    expect(within(column("Applied")).getByText("Backend Developer")).toBeInTheDocument();
    expect(within(column("Interview")).getByText("Platform Engineer")).toBeInTheDocument();
    expect(within(column("Rejected")).getByText("Data Engineer")).toBeInTheDocument();
    expect(within(column("Offer")).getByText("Empty")).toBeInTheDocument();
  });

  it("offers only valid moves, and none for a final status", async () => {
    renderApp("/");
    await screen.findByText("Platform Engineer");

    const select = within(column("Interview")).getByLabelText("Move Platform Engineer to");
    const options = within(select).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Move to…", "Offer", "Rejected"]);
    expect(within(column("Rejected")).queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("moves an application and refreshes the board", async () => {
    let sent: unknown;
    server.use(
      http.patch("/api/applications/1/status", async ({ request }) => {
        sent = await request.json();
        applications[0] = { ...applications[0]!, status: "screening" };
        return HttpResponse.json(applications[0]);
      }),
    );
    const { user } = renderApp("/");
    await screen.findByText("Backend Developer");

    await user.selectOptions(screen.getByLabelText("Move Backend Developer to"), "screening");

    expect(sent).toEqual({ status: "screening" });
    expect(await within(column("Screening")).findByText("Backend Developer")).toBeInTheDocument();
  });

  it("shows the API's message when a move is refused", async () => {
    server.use(
      http.patch("/api/applications/1/status", () =>
        HttpResponse.json({ error: "Status changed by another request; reload and try again" }, { status: 409 }),
      ),
    );
    const { user } = renderApp("/");
    await screen.findByText("Backend Developer");

    await user.selectOptions(screen.getByLabelText("Move Backend Developer to"), "screening");

    expect(await screen.findByRole("alert")).toHaveTextContent("Status changed by another request");
  });
});

describe("job types", () => {
  it("labels each card with its job type", async () => {
    renderApp("/");
    await screen.findByText("Backend Developer");
    expect(within(column("Applied")).getByText("Software engineering")).toBeInTheDocument();
    expect(within(column("Interview")).getByText("DevOps & IT")).toBeInTheDocument();
  });

  it("filters the board to one job type and back", async () => {
    const { user } = renderApp("/");
    await screen.findByText("Backend Developer");

    await user.click(screen.getByRole("button", { name: /^Data/ }));
    expect(screen.getByText("Data Engineer")).toBeInTheDocument();
    expect(screen.queryByText("Backend Developer")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All types" }));
    expect(screen.getByText("Backend Developer")).toBeInTheDocument();
  });
});

describe("adding an application", () => {
  it("doesn't create a company when the role is missing", async () => {
    let companyCreated = false;
    server.use(
      http.post("/api/companies", () => {
        companyCreated = true;
        return HttpResponse.json(company, { status: 201 });
      }),
    );
    const { user } = renderApp("/");
    await user.click((await screen.findAllByRole("button", { name: "Add application" }))[0]!);

    await user.selectOptions(screen.getByLabelText("Company"), "new");
    await user.type(screen.getByLabelText("Company name"), "Wix");
    await user.click(screen.getByRole("button", { name: "Save application" }));

    expect(await screen.findByText("Enter the role")).toBeInTheDocument();
    expect(companyCreated).toBe(false);
  });

  it("creates a new company and then the application", async () => {
    const calls: { url: string; body: unknown }[] = [];
    server.use(
      http.post("/api/companies", async ({ request }) => {
        calls.push({ url: "companies", body: await request.json() });
        return HttpResponse.json({ ...company, id: 7, name: "Wix" }, { status: 201 });
      }),
      http.post("/api/applications", async ({ request }) => {
        calls.push({ url: "applications", body: await request.json() });
        return HttpResponse.json(application({ id: 9, companyId: 7 }), { status: 201 });
      }),
    );
    const { user } = renderApp("/");
    await user.click((await screen.findAllByRole("button", { name: "Add application" }))[0]!);

    await user.selectOptions(screen.getByLabelText("Company"), "new");
    await user.type(screen.getByLabelText("Company name"), "Wix");
    await user.type(screen.getByLabelText("Role"), "Full-stack Developer");
    await user.click(screen.getByRole("button", { name: "Save application" }));

    await screen.findByRole("heading", { name: "Your applications" });
    expect(calls.map((c) => c.url)).toEqual(["companies", "applications"]);
    expect(calls[1]!.body).toMatchObject({ companyId: 7, roleTitle: "Full-stack Developer", jobUrl: null });
  });

  it("fills in the role and company from a job ad when AI is on", async () => {
    server.use(
      http.get("/api/ai/status", () => HttpResponse.json({ enabled: true, model: "test" })),
      http.post("/api/ai/parse-job", () =>
        HttpResponse.json({
          result: { roleTitle: "Backend Engineer", jobType: "software_engineering", companyName: "monday.com", location: null, seniority: null, skills: [], summary: "" },
          model: "test",
        }),
      ),
    );
    const { user } = renderApp("/");
    await user.click((await screen.findAllByRole("button", { name: "Add application" }))[0]!);

    await user.type(screen.getByLabelText("Job ad"), "We are hiring a Backend Engineer at monday.com to build APIs.");
    await user.click(await screen.findByRole("button", { name: "Fill in with AI" }));

    expect(await screen.findByDisplayValue("Backend Engineer")).toBeInTheDocument();
    // "monday.com" matched the existing company "Monday.com" instead of creating a duplicate.
    expect(screen.getByLabelText("Company")).toHaveValue(String(company.id));
    expect(screen.getByLabelText("Job type")).toHaveValue("software_engineering");
  });
});
