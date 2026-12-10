import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JOURNAL_ART } from "@/app/dashboard/overlays/journal-art";

// A PNG's height, from its header.
function pngHeight(publicPath: string) {
  return readFileSync(join(process.cwd(), "public", publicPath)).readUInt32BE(20);
}

describe("JOURNAL_ART", () => {
  it("repeats a strip cut from the photo where it says, at the height it says, down a phone page", () => {
    const strip = JOURNAL_ART.repeatRows!;

    expect((pngHeight(strip.src) / JOURNAL_ART.height) * 100).toBeCloseTo(strip.height, 1);
    expect(strip.top + strip.height).toBeLessThanOrEqual(100);
    // Below the header and above the photo's bottom edge.
    expect(strip.top).toBeGreaterThan(JOURNAL_ART.paperArea.top);
  });
});
