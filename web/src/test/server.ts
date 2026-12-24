import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

/**
 * A fake API for component tests. Each test starts logged out with no data and adds the
 * handlers it needs with server.use(...). Unknown requests fail the test, so a component
 * can't silently call an endpoint the test didn't expect.
 */
export const server = setupServer(
  http.get("/api/auth/me", () => HttpResponse.json({ error: "Not authenticated" }, { status: 401 })),
  http.get("/api/ai/status", () => HttpResponse.json({ enabled: false, model: null })),
);
