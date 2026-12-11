"use server";

import { refresh } from "next/cache";

/**
 * Sends back a freshly drawn page. Under a popup, use this instead of
 * router.refresh(): see useRedrawPage.
 */
export async function redrawPageAction() {
  refresh();
}
