import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { pool } from "../src/db/client.js";
import { resetDb, signedInAgent } from "./helpers.js";

beforeEach(resetDb);
afterAll(() => pool.end());

const credentials = { email: "dor@example.com", password: "correct-horse-battery" };

describe("rate limiting", () => {
  it("blocks repeated login attempts with 429", async () => {
    const app = createApp({ authRateLimit: 3 });
    for (let i = 0; i < 3; i++) {
      const res = await request(app).post("/auth/login").send({ ...credentials, password: `guess-${i}` });
      expect(res.status).toBe(401);
    }
    const blocked = await request(app).post("/auth/login").send(credentials);
    expect(blocked.status).toBe(429);
  });

  it("does not limit ordinary API routes", async () => {
    const app = createApp({ authRateLimit: 1 });
    const agent = request.agent(app);
    await agent.post("/auth/signup").send(credentials);
    for (let i = 0; i < 5; i++) {
      expect((await agent.get("/companies")).status).toBe(200);
    }
  });
});

describe("cross-origin protection", () => {
  const appOrigin = "https://jobs.example.com";

  it("refuses state-changing requests from another origin", async () => {
    const app = createApp({ appOrigin });
    const res = await request(app).post("/auth/signup").set("Origin", "https://evil.example").send(credentials);
    expect(res.status).toBe(403);
  });

  it("accepts requests from its own origin, and requests without an Origin header", async () => {
    const app = createApp({ appOrigin });
    const same = await request(app).post("/auth/signup").set("Origin", appOrigin).send(credentials);
    const none = await request(app).post("/auth/login").send(credentials);
    expect(same.status).toBe(201);
    expect(none.status).toBe(200);
  });

  it("allows cross-origin GET requests, which change nothing", async () => {
    const app = createApp({ appOrigin });
    const res = await request(app).get("/health").set("Origin", "https://evil.example");
    expect(res.status).toBe(200);
  });
});

describe("email uniqueness", () => {
  it("is case-insensitive in the database itself", async () => {
    await pool.query("INSERT INTO users (email, password_hash) VALUES ('Dor@Example.com', 'x')");
    await expect(
      pool.query("INSERT INTO users (email, password_hash) VALUES ('dor@example.com', 'x')"),
    ).rejects.toMatchObject({ code: "23505" });
  });
});

describe("concurrent status changes", () => {
  it("lets exactly one of two simultaneous changes win", async () => {
    const agent = await signedInAgent();
    const company = await agent.post("/companies").send({ name: "Wix" });
    const application = await agent
      .post("/applications")
      .send({ companyId: company.body.id, roleTitle: "Backend Developer" });

    // Both requests ask for the same move. Done one after another, the second is invalid
    // (rejected -> rejected). Done at the same moment, both read "screening" and pass the rule
    // check, so only the conditional UPDATE stops the second one. Either way: one 200, one 409.
    // The race runs many times because the check must hold every time, not just usually.
    for (let round = 0; round < 10; round++) {
      await pool.query("UPDATE applications SET status = 'screening' WHERE id = $1", [application.body.id]);
      const [a, b] = await Promise.all([
        agent.patch(`/applications/${application.body.id}/status`).send({ status: "rejected" }),
        agent.patch(`/applications/${application.body.id}/status`).send({ status: "rejected" }),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);
    }
  });
});
