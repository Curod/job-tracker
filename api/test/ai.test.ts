import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db/client.js";
import { resetDb, signedInAgent, type TestAgent } from "./helpers.js";

/**
 * A fake AI service on a random local port. It records what the API sent, so the tests check
 * the real HTTP contract between the two services without calling a real LLM.
 */
type Recorded = { path: string; auth: string | undefined; body: Record<string, unknown> };
let fake: Server;
let recorded: Recorded[] = [];
let fakeStatus = 200;
let llmEnabled = true;

function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data ? JSON.parse(data) : {}));
  });
}

beforeAll(async () => {
  fake = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/health") {
      res.end(JSON.stringify({ status: "ok", llmEnabled, model: llmEnabled ? "test-model" : null }));
      return;
    }
    const body = await readJson(req);
    recorded.push({ path: req.url!, auth: req.headers.authorization, body });
    res.statusCode = fakeStatus;
    res.end(JSON.stringify({ result: { echo: req.url, score: 80 }, model: "test-model" }));
  });
  await new Promise<void>((resolve) => fake.listen(0, "127.0.0.1", resolve));
  const { port } = fake.address() as AddressInfo;
  process.env.AI_SERVICE_URL = `http://127.0.0.1:${port}`;
  process.env.AI_SERVICE_TOKEN = "test-token";
});

afterAll(async () => {
  process.env.AI_SERVICE_URL = "";
  await new Promise((resolve) => fake.close(resolve));
  await pool.end();
});

let agent: TestAgent;
let applicationId: number;

beforeEach(async () => {
  await resetDb();
  recorded = [];
  fakeStatus = 200;
  llmEnabled = true;
  agent = await signedInAgent();
  const company = await agent.post("/companies").send({ name: "Monday.com" });
  const application = await agent.post("/applications").send({
    companyId: company.body.id,
    roleTitle: "Backend Developer",
    jobDescription: "We need a Node.js and PostgreSQL developer.",
  });
  applicationId = application.body.id;
});

describe("AI features", () => {
  it("reports whether AI is enabled", async () => {
    expect((await agent.get("/ai/status")).body).toEqual({ enabled: true, model: "test-model" });
    llmEnabled = false;
    expect((await agent.get("/ai/status")).body).toEqual({ enabled: false, model: null });
  });

  it("parses a job ad through the AI service, with the service token", async () => {
    const res = await agent.post("/ai/parse-job").send({ text: "Backend Developer at Wix. Node.js, 3+ years." });
    expect(res.status).toBe(200);
    expect(recorded[0]).toMatchObject({ path: "/parse-job", auth: "Bearer test-token" });
  });

  it("requires a CV for the fit analysis", async () => {
    const res = await agent.post(`/applications/${applicationId}/ai/fit_analysis`);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/CV/);
    expect(recorded).toHaveLength(0);
  });

  it("runs an analysis with the job and CV, stores it, and returns the latest per kind", async () => {
    await agent.put("/profile/cv").send({ cvText: "Software developer, C/C++ on Linux." });

    const first = await agent.post(`/applications/${applicationId}/ai/fit_analysis`);
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ kind: "fit_analysis", model: "test-model" });
    expect(recorded[0]!.body).toMatchObject({
      jobDescription: "We need a Node.js and PostgreSQL developer.",
      roleTitle: "Backend Developer",
      companyName: "Monday.com",
      cvText: "Software developer, C/C++ on Linux.",
    });

    const second = await agent.post(`/applications/${applicationId}/ai/fit_analysis`);
    await agent.post(`/applications/${applicationId}/ai/interview_prep`);

    const latest = await agent.get(`/applications/${applicationId}/ai`);
    expect(latest.body).toHaveLength(2);
    expect(latest.body.find((a: { kind: string }) => a.kind === "fit_analysis").id).toBe(second.body.id);
  });

  it("requires a job description", async () => {
    await agent.patch(`/applications/${applicationId}`).send({ jobDescription: null });
    const res = await agent.post(`/applications/${applicationId}/ai/interview_prep`);
    expect(res.status).toBe(400);
  });

  it("rejects an unknown analysis kind", async () => {
    const res = await agent.post(`/applications/${applicationId}/ai/horoscope`);
    expect(res.status).toBe(400);
  });

  it("turns AI service failures into clear errors", async () => {
    fakeStatus = 500;
    expect((await agent.post(`/applications/${applicationId}/ai/interview_prep`)).status).toBe(502);
    fakeStatus = 503;
    expect((await agent.post(`/applications/${applicationId}/ai/interview_prep`)).status).toBe(503);
  });

  it("returns 503 when no AI service is configured", async () => {
    const url = process.env.AI_SERVICE_URL;
    process.env.AI_SERVICE_URL = "";
    try {
      expect((await agent.get("/ai/status")).body.enabled).toBe(false);
      expect((await agent.post(`/applications/${applicationId}/ai/interview_prep`)).status).toBe(503);
    } finally {
      process.env.AI_SERVICE_URL = url;
    }
  });

  it("keeps analyses private to their owner", async () => {
    const bob = await signedInAgent("bob-ai@example.com");
    expect((await bob.get(`/applications/${applicationId}/ai`)).status).toBe(404);
    expect((await bob.post(`/applications/${applicationId}/ai/interview_prep`)).status).toBe(404);
    expect(recorded).toHaveLength(0);
  });
});

describe("profile", () => {
  it("saves, trims and clears the CV", async () => {
    const saved = await agent.put("/profile/cv").send({ cvText: "  My CV  " });
    expect(saved.body.cvText).toBe("My CV");
    expect((await agent.get("/profile")).body.cvText).toBe("My CV");

    const cleared = await agent.put("/profile/cv").send({ cvText: "   " });
    expect(cleared.body.cvText).toBeNull();
  });
});
