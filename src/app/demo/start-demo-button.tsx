"use client";

import { useFormStatus } from "react-dom";
import { startDemoAction } from "@/app/actions/demo";
import { Button } from "@/components/ui/button";

/**
 * Starts a fresh demo. Sends the browser's time zone along, so the sample
 * week lines up with the visitor's own clock.
 */
export function StartDemoButton({ children, variant }: { children: React.ReactNode; variant?: "outline" }) {
  return (
    <form
      // Read when pressed, in the browser (the page itself is drawn on the server).
      action={(formData) => {
        formData.set("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone);
        return startDemoAction(formData);
      }}
      className="flex flex-col"
    >
      <SubmitButton variant={variant}>{children}</SubmitButton>
    </form>
  );
}

function SubmitButton({ children, variant }: { children: React.ReactNode; variant?: "outline" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending}>
      {pending ? "Setting up your demo…" : children}
    </Button>
  );
}
