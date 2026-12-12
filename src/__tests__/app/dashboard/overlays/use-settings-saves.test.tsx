import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSettingsSaves } from "@/app/dashboard/overlays/use-settings-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import { makeQueryClient } from "@/lib/query-client";
import { settingsQuery } from "@/lib/settings-store";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), put: vi.fn() },
}));

const SETTINGS = { timezone: "Europe/London", extraTimezones: ["Asia/Tokyo"], use24HourClock: false };

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(settingsQuery.queryKey, SETTINGS);
  const { result } = renderHook(useSettingsSaves, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  return { result, settings: () => queryClient.getQueryData(settingsQuery.queryKey)! };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useSettingsSaves", () => {
  it("changes the time zone at once, and redraws the page once it's saved", async () => {
    vi.mocked(api.put).mockResolvedValue(null);
    const { result, settings } = setUp();

    act(() => result.current.setTimezone("America/Denver"));

    await waitFor(() => expect(settings().timezone).toBe("America/Denver"));
    expect(api.put).toHaveBeenCalledWith("/api/settings/timezone", { timezone: "America/Denver" });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("changes the calendar display at once, without redrawing the page", async () => {
    vi.mocked(api.put).mockResolvedValue(null);
    const { result, settings } = setUp();

    act(() => result.current.setDisplay({ extraTimezones: [], use24HourClock: true }));

    await waitFor(() => expect(settings()).toMatchObject({ extraTimezones: [], use24HourClock: true }));
    expect(api.put).toHaveBeenCalledWith("/api/settings/display", { extraTimezones: [], clockFormat: "24" });
    await act(async () => {});
    expect(refresh).not.toHaveBeenCalled();
  });

  it("puts the time zone back and says so when the save fails", async () => {
    vi.mocked(api.put).mockRejectedValue(new ApiRequestError(400, "Not a recognized timezone"));
    const { result, settings } = setUp();

    act(() => result.current.setTimezone("America/Denver"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't change your time zone to America/Denver. It's back as it was."));
    expect(settings().timezone).toBe("Europe/London");
  });
});
