import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import PrivacyPage from "@/app/privacy/page";

describe("PrivacyPage", () => {
  it("has the Limited Use statement Google asks for, and a way to ask for deletion", () => {
    render(<PrivacyPage />);

    expect(screen.getByRole("link", { name: "Google API Services User Data Policy" })).toHaveAttribute(
      "href",
      "https://developers.google.com/terms/api-services-user-data-policy",
    );
    expect(screen.getByText(/including the Limited Use requirements/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Deleting your data" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "privacy@mindfulplanner.app" })[0]).toHaveAttribute(
      "href",
      "mailto:privacy@mindfulplanner.app",
    );
  });
});
