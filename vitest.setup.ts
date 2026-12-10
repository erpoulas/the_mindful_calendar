import "dotenv/config";
import "@testing-library/jest-dom/vitest";

// jsdom has no scrolling and logs "Not implemented" for scrollTo, which
// every closing popup calls (src/lib/freeze-page.ts).
if (typeof window !== "undefined") window.scrollTo = () => {};
