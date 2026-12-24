import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { me } from "./fixtures";
import { renderApp } from "./render";
import { server } from "./server";

function loggedInApi() {
  let loggedIn = true;
  server.use(
    http.get("/api/auth/me", () =>
      loggedIn ? HttpResponse.json(me) : HttpResponse.json({ error: "Not authenticated" }, { status: 401 }),
    ),
    http.post("/api/auth/logout", () => {
      loggedIn = false;
      return new HttpResponse(null, { status: 204 });
    }),
    http.get("/api/applications", () => HttpResponse.json([])),
  );
}

describe("authentication", () => {
  it("sends a logged-out visitor to the login page", async () => {
    renderApp("/stats");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  it("logs in and shows the board", async () => {
    let sent: unknown;
    server.use(
      http.post("/api/auth/login", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(me);
      }),
      http.get("/api/applications", () => HttpResponse.json([])),
    );
    const { user } = renderApp("/");

    await user.type(await screen.findByLabelText("Email"), "dor@example.com");
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Your applications" })).toBeInTheDocument();
    expect(screen.getByText("dor@example.com")).toBeInTheDocument();
    expect(sent).toEqual({ email: "dor@example.com", password: "correct-horse-battery" });
  });

  it("shows the API's error for wrong credentials", async () => {
    server.use(
      http.post("/api/auth/login", () => HttpResponse.json({ error: "Invalid email or password" }, { status: 401 })),
    );
    const { user } = renderApp("/login");

    await user.type(await screen.findByLabelText("Email"), "dor@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("shows validation errors next to the right field on sign-up", async () => {
    server.use(
      http.post("/api/auth/signup", () =>
        HttpResponse.json(
          { error: "Validation failed", issues: [{ path: "password", message: "Too small: expected string to have >=8 characters" }] },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderApp("/signup");

    await user.type(await screen.findByLabelText("Email"), "dor@example.com");
    await user.type(screen.getByLabelText(/^Password/), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(/expected string to have >=8 characters/)).toBeInTheDocument();
  });

  // Regression test: logging out once left the app on a blank page instead of the login page.
  it("returns to the login page after logging out", async () => {
    loggedInApi();
    const { user } = renderApp("/");

    await user.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  it("drops the previous user's cached data on logout", async () => {
    loggedInApi();
    const { user, queryClient } = renderApp("/");
    await screen.findByRole("heading", { name: "Your applications" });
    expect(queryClient.getQueryData(["applications"])).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Log out" }));
    await screen.findByRole("heading", { name: "Log in" });

    expect(queryClient.getQueryData(["applications"])).toBeUndefined();
  });
});
