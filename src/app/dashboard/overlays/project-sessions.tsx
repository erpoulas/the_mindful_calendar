import Link from "next/link";
import { ChevronDown } from "lucide-react";

type SessionLine = { id: string; label: string; href: string };

/**
 * The project's progress line, which opens with one click to show its
 * calendar sessions: the next couple coming up and the last couple done,
 * each opening its event. Folded by default so the page stays calm; with no
 * sessions it's just the progress line. A plain <details>, so it needs no
 * JavaScript of its own.
 */
export function ProjectSessions({
  recent,
  upcoming,
  children,
}: {
  recent: SessionLine[];
  upcoming: SessionLine[];
  /** The progress line, shown as the fold's handle. */
  children: React.ReactNode;
}) {
  if (recent.length === 0 && upcoming.length === 0) return <>{children}</>;

  return (
    <details className="group">
      <summary
        title="Show sessions"
        className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm [&::-webkit-details-marker]:hidden"
      >
        {children}
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden
        />
        <span className="sr-only">Sessions</span>
      </summary>
      <div className="mt-2 flex flex-col gap-2 border-l-2 border-amber-900/10 pl-3">
        <SessionGroup heading="Coming up" sessions={upcoming} />
        <SessionGroup heading="Recent" sessions={recent} />
      </div>
    </details>
  );
}

function SessionGroup({ heading, sessions }: { heading: string; sessions: SessionLine[] }) {
  if (sessions.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-amber-800 uppercase">{heading}</p>
      <ul className="mt-0.5 flex flex-col">
        {sessions.map((session) => (
          <li key={session.id} className="min-w-0">
            <Link
              href={session.href}
              prefetch
              title={session.label}
              className="block truncate rounded-sm py-0.5 text-sm text-muted-foreground hover:text-foreground"
            >
              {session.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
