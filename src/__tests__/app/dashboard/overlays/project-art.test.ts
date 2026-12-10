import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PROJECT_ART } from "@/app/dashboard/overlays/project-art";

// A PNG's height, from its header.
function pngHeight(publicPath: string) {
  return readFileSync(join(process.cwd(), "public", publicPath)).readUInt32BE(20);
}

describe("PROJECT_ART", () => {
  it("repeats a strip cut from the photo where it says, at the height it says, down a phone page", () => {
    const strip = PROJECT_ART.repeatRows!;

    expect((pngHeight(strip.src) / PROJECT_ART.height) * 100).toBeCloseTo(strip.height, 1);
    expect(strip.top + strip.height).toBeLessThanOrEqual(100);
  });
});
