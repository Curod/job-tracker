import { describe, expect, it } from "vitest";
import { safeHref } from "../domain/format";
import { canTransition, nextStatuses } from "../domain/status";

describe("status rules (mirror of the API)", () => {
  it("allows forward moves and rejection, never backwards", () => {
    expect(canTransition("applied", "interview")).toBe(true);
    expect(canTransition("interview", "rejected")).toBe(true);
    expect(canTransition("interview", "screening")).toBe(false);
  });

  it("treats offer and rejected as final", () => {
    expect(nextStatuses("offer")).toEqual([]);
    expect(nextStatuses("rejected")).toEqual([]);
  });
});

describe("safeHref", () => {
  it("allows http and https links", () => {
    expect(safeHref("https://www.wix.com/jobs")).toBe("https://www.wix.com/jobs");
  });

  it("refuses script and data URLs", () => {
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("data:text/html,<script>alert(1)</script>")).toBeUndefined();
    expect(safeHref("not a url")).toBeUndefined();
  });
});
