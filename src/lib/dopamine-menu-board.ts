import type { DopamineCourse } from "./dopamine-courses";
import { storedDopamineMenuItems } from "./stored-reads";

/** The Dopamine menu popup's data, as kept in the browser's store. */
export type DopamineMenu = {
  items: { id: string; text: string; intentionId: string | null; course: DopamineCourse | null }[];
  /** A random item to suggest when the popup opens (picks aren't stored; see stored-reads.ts). */
  pickId: string | null;
};

export async function readDopamineMenu(userId: string): Promise<DopamineMenu> {
  const items = (await storedDopamineMenuItems(userId)).map(({ id, text, intentionId, course }) => ({
    id,
    text,
    intentionId,
    course,
  }));
  return { items, pickId: items[Math.floor(Math.random() * items.length)]?.id ?? null };
}
