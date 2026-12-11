import { describe, expect, it } from "vitest";
import { makeQueryClient } from "@/lib/query-client";
import { StoreArea } from "@/lib/store-area";

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(["affirmations"], ["I can"]);
  queryClient.setQueryData(["affirmations", "other copy"], ["I can"]);
  queryClient.setQueryData(["events"], ["Gym"]);
  return { queryClient, area: new StoreArea(queryClient, "affirmations") };
}

describe("StoreArea", () => {
  it("puts every copy in its area back as it was, to undo a change whose save failed", () => {
    const { queryClient, area } = setUp();
    const undo = area.snapshot();
    queryClient.setQueryData(["affirmations"], ["Changed"]);
    queryClient.setQueryData(["affirmations", "other copy"], ["Changed"]);
    queryClient.setQueryData(["events"], ["Run"]);

    undo();

    expect(queryClient.getQueryData(["affirmations"])).toEqual(["I can"]);
    expect(queryClient.getQueryData(["affirmations", "other copy"])).toEqual(["I can"]);
    expect(queryClient.getQueryData(["events"])).toEqual(["Run"]);
  });

  it("refreshes only its own area", async () => {
    const { queryClient, area } = setUp();

    await area.refresh();

    expect(queryClient.getQueryState(["affirmations"])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(["events"])?.isInvalidated).toBe(false);
  });
});
