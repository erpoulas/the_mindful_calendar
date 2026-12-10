import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// jsdom applies no stylesheets, so these read the rules themselves.
const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function rulesFor(selector: string) {
  const escaped = selector.replace(/[[\]]/g, "\\$&");
  return [...css.matchAll(new RegExp(`(^|[},])\\s*${escaped}\\s*\\{([^}]*)\\}`, "g"))].map((match) => match[2]);
}

describe("globals.css", () => {
  it("keeps a frozen scroll box's scrollbar space, so the page behind a popup doesn't jump wider", () => {
    expect(rulesFor("[data-background-scroll]").join(";")).toMatch(/scrollbar-gutter:\s*stable/);
  });
});
