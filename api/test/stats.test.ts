import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db/client.js";
import { resetDb, signedInAgent, type TestAgent } from "./helpers.js";

let agent: TestAgent;

beforeEach(async () => {
  await resetDb();
  agent = await signedInAgent();
});
afterAll(() => pool.end());

async function apply(companyId: number, cvVersion: string | null, status?: string) {
  const res = await agent.post("/applications").send({ companyId, roleTitle: "Developer", cvVersion });
  if (status) await agent.patch(`/applications/${res.body.id}/status`).send({ status });
}

describe("GET /stats", () => {
  it("returns zeros for a new user", async () => {
    const res = await agent.get("/stats");
    expect(res.body).toEqual({
      total: 0,
      responseRate: null,
      byStatus: { applied: 0, screening: 0, interview: 0, offer: 0, rejected: 0 },
      byCvVersion: [],
    });
  });

  it("counts statuses and response rate per CV version", async () => {
    const company = await agent.post("/companies").send({ name: "Wix" });
    const id = company.body.id;
    await apply(id, "v1");
    await apply(id, "v1");
    await apply(id, "v1", "rejected");
    await apply(id, "v2", "interview");
    await apply(id, null);

    const res = await agent.get("/stats");
    expect(res.body.total).toBe(5);
    expect(res.body.byStatus).toMatchObject({ applied: 3, interview: 1, rejected: 1 });
    expect(res.body.responseRate).toBeCloseTo(2 / 5);
    expect(res.body.byCvVersion).toEqual([
      { cvVersion: "v1", total: 3, responded: 1, responseRate: 1 / 3 },
      { cvVersion: "v2", total: 1, responded: 1, responseRate: 1 },
      { cvVersion: null, total: 1, responded: 0, responseRate: 0 },
    ]);
  });

  it("only counts the user's own applications", async () => {
    const company = await agent.post("/companies").send({ name: "Wix" });
    await apply(company.body.id, "v1");

    const bob = await signedInAgent("bob-stats@example.com");
    expect((await bob.get("/stats")).body.total).toBe(0);
  });
});
