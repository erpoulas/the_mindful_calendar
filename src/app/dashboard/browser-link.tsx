"use client";

/** Goes to another address on this page at once: the address changes in the browser, with no server trip. */
export function showAddress(href: string) {
  window.history.pushState(null, "", href);
}

/**
 * A link to another view of something already in the browser's store (a
 * week, a quick list). Clicking it redraws from the store (showAddress);
 * opening it in a new tab still works like any link.
 */
export function BrowserLink({ href, ...anchorProps }: { href: string } & Omit<React.ComponentProps<"a">, "href" | "onClick">) {
  return (
    <a
      {...anchorProps}
      href={href}
      onClick={(event) => {
        const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
        if (opensElsewhere) return;
        event.preventDefault();
        showAddress(href);
      }}
    />
  );
}
