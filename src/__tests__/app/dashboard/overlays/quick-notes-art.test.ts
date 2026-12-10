import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { QUICK_NOTES_ART } from "@/app/dashboard/overlays/quick-notes-art";

// A PNG's height, from its header.
function pngHeight(publicPath: string) {
  return readFileSync(join(process.cwd(), "public", publicPath)).readUInt32BE(20);
}

describe("QUICK_NOTES_ART", () => {
  const strip = QUICK_NOTES_ART.repeatRows!;
  const lineGap = QUICK_NOTES_ART.ruledLines!.spacing;

  it("repeats a strip a whole number of ruled lines tall, so rows stay on the lines down a phone page", () => {
    const lines = strip.height / lineGap;
    expect(lines).toBeCloseTo(Math.round(lines), 6);
  });

  it("is cut from the photo where it says, at the height it says", () => {
    const stripRows = pngHeight(strip.src);
    expect((stripRows / QUICK_NOTES_ART.height) * 100).toBeCloseTo(strip.height, 1);
    expect(strip.top + strip.height).toBeLessThanOrEqual(100);
  });
});
