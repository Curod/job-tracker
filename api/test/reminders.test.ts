import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db/client.js";
import { resetDb, signedInAgent, type TestAgent } from "./helpers.js";

let agent: TestAgent;
let applicationId: number;

beforeEach(async () => {
  await resetDb();
  agent = await signedInAgent();
  const company = await agent.post("/companies").send({ name: "Monday.com" });
  const application = await agent
    .post("/applications")
    .send({ companyId: company.body.id, roleTitle: "Backend Developer" });
  applicationId = application.body.id;
});
afterAll(() => pool.end());

describe("reminders API", () => {
  it("creates a manual reminder and lists it with its application", async () => {
    const created = await agent
      .post(`/applications/${applicationId}/reminders`)
      .send({ dueOn: "2027-01-05", message: "Follow up with the recruiter" });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ source: "manual", doneAt: null });

    const list = await agent.get("/reminders");
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ roleTitle: "Backend Developer", companyName: "Monday.com" });
  });

  it("lists reminders in due-date order", async () => {
    await agent.post(`/applications/${applicationId}/reminders`).send({ dueOn: "2027-02-01", message: "Later" });
    await agent.post(`/applications/${applicationId}/reminders`).send({ dueOn: "2027-01-01", message: "Sooner" });

    const list = await agent.get("/reminders");
    expect(list.body.map((r: { message: string }) => r.message)).toEqual(["Sooner", "Later"]);
  });

  it("marks a reminder done, hides it from the open list, and can reopen it", async () => {
    const created = await agent
      .post(`/applications/${applicationId}/reminders`)
      .send({ dueOn: "2027-01-05", message: "Send thank-you email" });

    const done = await agent.patch(`/reminders/${created.body.id}`).send({ done: true });
    expect(done.body.doneAt).not.toBeNull();
    expect((await agent.get("/reminders")).body).toHaveLength(0);
    expect((await agent.get("/reminders?status=all")).body).toHaveLength(1);

    const reopened = await agent.patch(`/reminders/${created.body.id}`).send({ done: false });
    expect(reopened.body.doneAt).toBeNull();
  });

  it("validates the due date and message", async () => {
    const res = await agent
      .post(`/applications/${applicationId}/reminders`)
      .send({ dueOn: "next week", message: "" });
    expect(res.status).toBe(400);
    expect(res.body.issues).toHaveLength(2);
  });

  it("allows only one open automatic reminder per application", async () => {
    const insert = `INSERT INTO reminders (application_id, due_on, message, source)
                    VALUES ($1, '2027-01-01', 'Follow up', 'auto') ON CONFLICT DO NOTHING`;
    await pool.query(insert, [applicationId]);
    await pool.query(insert, [applicationId]);

    const { rows } = await pool.query("SELECT count(*)::int AS count FROM reminders");
    expect(rows[0].count).toBe(1);
  });

  it("keeps reminders private to their owner", async () => {
    const created = await agent
      .post(`/applications/${applicationId}/reminders`)
      .send({ dueOn: "2027-01-05", message: "Private" });
    const bob = await signedInAgent("bob-reminders@example.com");

    expect((await bob.get("/reminders")).body).toEqual([]);
    expect((await bob.get(`/applications/${applicationId}/reminders`)).status).toBe(404);
    expect((await bob.post(`/applications/${applicationId}/reminders`).send({ dueOn: "2027-01-05", message: "x" })).status).toBe(404);
    expect((await bob.patch(`/reminders/${created.body.id}`).send({ done: true })).status).toBe(404);
    expect((await bob.delete(`/reminders/${created.body.id}`)).status).toBe(404);
  });
});
