// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));

const NEW_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const call = (handler: (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>, method: string, params: Record<string, string>, body?: unknown) =>
  handler(
    new Request("http://localhost/api/x", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest,
    { params: Promise.resolve(params) },
  );

afterEach(() => {
  vi.clearAllMocks();
});
import { GET, POST } from "@/app/api/journals/route";
import { createJournal } from "@/lib/journals";
import { storedJournals } from "@/lib/stored-reads";

vi.mock("@/lib/stored-reads", () => ({ storedJournals: vi.fn(async () => [{ id: "j1", name: "Gratitude" }]) }));
vi.mock("@/lib/journals", () => ({ createJournal: vi.fn(async () => ({ id: NEW_ID })) }));

describe("/api/journals", () => {
  it("GET answers with the user's journals", async () => {
    expect(await (await call(GET, "GET", {})).json()).toEqual([{ id: "j1", name: "Gratitude" }]);
    expect(storedJournals).toHaveBeenCalledWith("user-1");
  });

  it("POST starts one with the browser's id", async () => {
    expect((await call(POST, "POST", {}, { id: NEW_ID, name: " Dreams " })).status).toBe(200);
    expect(createJournal).toHaveBeenCalledWith({}, { userId: "user-1", id: NEW_ID, name: "Dreams" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals"]);
  });

  it("POST turns down a blank name", async () => {
    expect((await call(POST, "POST", {}, { name: " " })).status).toBe(400);
  });
});
