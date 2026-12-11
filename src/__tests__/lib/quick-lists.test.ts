import { describe, expect, it } from "vitest";
import { withRollback } from "@/test/withRollback";
import { createPostIt, listPostIts } from "@/lib/post-its";
import {
  addQuickListItem,
  countOpenQuickListItems,
  createQuickList,
  deleteQuickList,
  deleteQuickListItem,
  getQuickListDetail,
  listQuickListPreviews,
  listQuickLists,
  listQuickListsWithItems,
  markQuickListOpened,
  setQuickListItemDone,
  toggleQuickListItem,
  updateQuickList,
  updateQuickListItemText,
} from "@/lib/quick-lists";

describe("createQuickList", () => {
  it("creates a list with the given name for the user", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });

      expect(list.name).toBe("Groceries");
      expect(list.userId).toBe("test-user-1");
    });
  });
});

describe("listQuickLists", () => {
  it("returns an empty list for a user with no quick lists", async () => {
    await withRollback(async (tx) => {
      const result = await listQuickLists(tx, "test-user-1");
      expect(result).toEqual([]);
    });
  });

  it("returns all of the given user's quick lists", async () => {
    await withRollback(async (tx) => {
      await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });

      const result = await listQuickLists(tx, "test-user-1");

      expect(result.map((l) => l.name).sort()).toEqual(["Errands", "Groceries"]);
    });
  });

  it("never returns another user's quick lists", async () => {
    await withRollback(async (tx) => {
      await createQuickList(tx, { userId: "test-user-1", name: "Mine" });
      await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await listQuickLists(tx, "test-user-1");

      expect(result.map((l) => l.name)).toEqual(["Mine"]);
    });
  });

  it("puts the most recently opened list first", async () => {
    await withRollback(async (tx) => {
      const errands = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const groceries = await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });
      await tx.quickList.update({ where: { id: errands.id }, data: { lastOpenedAt: new Date("2026-12-02") } });
      await tx.quickList.update({ where: { id: groceries.id }, data: { lastOpenedAt: new Date("2026-12-01") } });

      const result = await listQuickLists(tx, "test-user-1");

      expect(result.map((l) => l.name)).toEqual(["Errands", "Groceries"]);
    });
  });
});

describe("createQuickList's opened time", () => {
  it("counts a new list as just opened", async () => {
    await withRollback(async (tx) => {
      const before = Date.now();
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Packing" });

      expect(list.lastOpenedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    });
  });
});

describe("markQuickListOpened", () => {
  it("moves the list to the front of the recently opened order", async () => {
    await withRollback(async (tx) => {
      const errands = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });
      await tx.quickList.update({ where: { id: errands.id }, data: { lastOpenedAt: new Date("2020-01-01") } });

      await markQuickListOpened(tx, { userId: "test-user-1", quickListId: errands.id });

      const result = await listQuickLists(tx, "test-user-1");
      expect(result[0].name).toBe("Errands");
    });
  });

  it("leaves another user's list alone", async () => {
    await withRollback(async (tx) => {
      const theirs = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });
      await tx.quickList.update({ where: { id: theirs.id }, data: { lastOpenedAt: new Date("2020-01-01") } });

      await markQuickListOpened(tx, { userId: "test-user-1", quickListId: theirs.id });

      const after = await tx.quickList.findUniqueOrThrow({ where: { id: theirs.id } });
      expect(after.lastOpenedAt).toEqual(new Date("2020-01-01"));
    });
  });
});

describe("listQuickListPreviews", () => {
  it("returns each list, most recently opened first, with its first two items", async () => {
    await withRollback(async (tx) => {
      const groceries = await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });
      for (const text of ["Milk", "Eggs", "Bread"]) {
        await addQuickListItem(tx, { userId: "test-user-1", quickListId: groceries.id, text });
      }
      const empty = await createQuickList(tx, { userId: "test-user-1", name: "Ideas" });
      await tx.quickList.update({ where: { id: empty.id }, data: { lastOpenedAt: new Date("2020-01-01") } });
      await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await listQuickListPreviews(tx, "test-user-1");

      expect(result.map((l) => l.name)).toEqual(["Groceries", "Ideas"]);
      expect(result[0].items.map((i) => i.text)).toEqual(["Milk", "Eggs"]);
      expect(result[1].items).toEqual([]);
    });
  });
});

describe("getQuickListDetail", () => {
  it("returns null when the list doesn't exist", async () => {
    await withRollback(async (tx) => {
      const result = await getQuickListDetail(tx, {
        userId: "test-user-1",
        quickListId: "does-not-exist",
      });
      expect(result).toBeNull();
    });
  });

  it("returns null when the list belongs to another user", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await getQuickListDetail(tx, {
        userId: "test-user-1",
        quickListId: list.id,
      });

      expect(result).toBeNull();
    });
  });

  it("returns the list with its items", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, text: "Bank" });
      await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Post office",
      });

      const result = await getQuickListDetail(tx, {
        userId: "test-user-1",
        quickListId: list.id,
      });

      expect(result?.name).toBe("Errands");
      expect(result?.items.map((i) => i.text)).toEqual(["Bank", "Post office"]);
    });
  });
});

describe("updateQuickList", () => {
  it("renames the list", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });

      const updated = await updateQuickList(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        name: "Weekend errands",
      });

      expect(updated?.name).toBe("Weekend errands");
    });
  });

  it("returns null when the list doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await updateQuickList(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        name: "Hijacked",
      });

      expect(result).toBeNull();
    });
  });
});

describe("deleteQuickList", () => {
  it("deletes the list and its items", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, text: "Bank" });

      await deleteQuickList(tx, { userId: "test-user-1", quickListId: list.id });

      const result = await getQuickListDetail(tx, {
        userId: "test-user-1",
        quickListId: list.id,
      });
      expect(result).toBeNull();

      const items = await tx.quickListItem.findMany({ where: { quickListId: list.id } });
      expect(items).toEqual([]);
    });
  });

  it("returns null when the list doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await deleteQuickList(tx, { userId: "test-user-1", quickListId: list.id });

      expect(result).toBeNull();
    });
  });
});

describe("addQuickListItem", () => {
  it("adds an item to the list", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });

      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Bank",
      });

      expect(item?.text).toBe("Bank");
      expect(item?.done).toBe(false);
    });
  });

  it("returns null when the list doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });

      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Sneaky item",
      });

      expect(item).toBeNull();
    });
  });
});

describe("toggleQuickListItem", () => {
  it("marks a not-done item as done", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Bank",
      });

      const updated = await toggleQuickListItem(tx, {
        userId: "test-user-1",
        itemId: item!.id,
      });

      expect(updated?.done).toBe(true);
    });
  });

  it("marks a done item as not-done (reversible)", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Bank",
      });

      await toggleQuickListItem(tx, { userId: "test-user-1", itemId: item!.id });
      const revertedBack = await toggleQuickListItem(tx, {
        userId: "test-user-1",
        itemId: item!.id,
      });

      expect(revertedBack?.done).toBe(false);
    });
  });

  it("returns null when the item's list doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });
      const item = await addQuickListItem(tx, {
        userId: "test-user-2",
        quickListId: list.id,
        text: "Sneaky item",
      });

      const result = await toggleQuickListItem(tx, {
        userId: "test-user-1",
        itemId: item!.id,
      });

      expect(result).toBeNull();
    });
  });

  it("stamps doneAt when marking an item done", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Bank",
      });

      const updated = await toggleQuickListItem(tx, {
        userId: "test-user-1",
        itemId: item!.id,
      });

      expect(updated?.doneAt).toBeInstanceOf(Date);
    });
  });

  it("clears doneAt when marking a done item not-done again", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Bank",
      });

      await toggleQuickListItem(tx, { userId: "test-user-1", itemId: item!.id });
      const revertedBack = await toggleQuickListItem(tx, {
        userId: "test-user-1",
        itemId: item!.id,
      });

      expect(revertedBack?.doneAt).toBeNull();
    });
  });
});

describe("countOpenQuickListItems", () => {
  it("returns 0 for a user with no quick lists", async () => {
    await withRollback(async (tx) => {
      const result = await countOpenQuickListItems(tx, "test-user-1");
      expect(result).toBe(0);
    });
  });

  it("counts only not-done items across all of the user's lists", async () => {
    await withRollback(async (tx) => {
      const errands = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const groceries = await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });
      const bank = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: errands.id,
        text: "Bank",
      });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: errands.id, text: "Post office" });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: groceries.id, text: "Milk" });
      await toggleQuickListItem(tx, { userId: "test-user-1", itemId: bank!.id });

      const result = await countOpenQuickListItems(tx, "test-user-1");

      expect(result).toBe(2);
    });
  });

  it("never counts another user's items", async () => {
    await withRollback(async (tx) => {
      const mine = await createQuickList(tx, { userId: "test-user-1", name: "Mine" });
      const theirs = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: mine.id, text: "Mine" });
      await addQuickListItem(tx, { userId: "test-user-2", quickListId: theirs.id, text: "Theirs" });

      const result = await countOpenQuickListItems(tx, "test-user-1");

      expect(result).toBe(1);
    });
  });
});

describe("updateQuickListItemText", () => {
  it("changes an item's text and leaves whether it's done alone", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Bnak",
      });
      await toggleQuickListItem(tx, { userId: "test-user-1", itemId: item!.id });

      const updated = await updateQuickListItemText(tx, {
        userId: "test-user-1",
        itemId: item!.id,
        text: "Bank",
      });

      expect(updated?.text).toBe("Bank");
      expect(updated?.done).toBe(true);
    });
  });

  it("refuses to edit another user's item", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const item = await addQuickListItem(tx, {
        userId: "test-user-1",
        quickListId: list.id,
        text: "Bank",
      });

      const result = await updateQuickListItemText(tx, {
        userId: "test-user-2",
        itemId: item!.id,
        text: "Hacked",
      });

      expect(result).toBeNull();
      const detail = await getQuickListDetail(tx, { userId: "test-user-1", quickListId: list.id });
      expect(detail?.items[0].text).toBe("Bank");
    });
  });
});

describe("deleteQuickListItem", () => {
  it("removes just that item from the list", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const bank = await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, text: "Bank" });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, text: "Post office" });

      const deleted = await deleteQuickListItem(tx, { userId: "test-user-1", itemId: bank!.id });

      expect(deleted?.id).toBe(bank!.id);
      const detail = await getQuickListDetail(tx, { userId: "test-user-1", quickListId: list.id });
      expect(detail?.items.map((item) => item.text)).toEqual(["Post office"]);
    });
  });

  it("refuses to delete another user's item", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Errands" });
      const item = await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, text: "Bank" });

      const result = await deleteQuickListItem(tx, { userId: "test-user-2", itemId: item!.id });

      expect(result).toBeNull();
      const detail = await getQuickListDetail(tx, { userId: "test-user-1", quickListId: list.id });
      expect(detail?.items).toHaveLength(1);
    });
  });
});

const LIST_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const ITEM_ID = "2b3c4d5e-6f7a-4b9c-8d1e-2f3a4b5c6d7e";

describe("made in the browser, with their own ids", () => {
  it("saving a new list again returns the first copy", async () => {
    await withRollback(async (tx) => {
      await createQuickList(tx, { userId: "test-user-1", id: LIST_ID, name: "Groceries" });
      const again = await createQuickList(tx, { userId: "test-user-1", id: LIST_ID, name: "Groceries" });

      expect(again.id).toBe(LIST_ID);
      expect(await listQuickLists(tx, "test-user-1")).toHaveLength(1);
    });
  });

  it("saving a new item again returns the first copy", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, id: ITEM_ID, text: "Milk" });
      const again = await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, id: ITEM_ID, text: "Milk" });

      expect(again?.id).toBe(ITEM_ID);
      expect((await getQuickListDetail(tx, { userId: "test-user-1", quickListId: list.id }))?.items).toHaveLength(1);
    });
  });

  it("an item added to the Post-its list keeps its id, and makes one post-it", async () => {
    await withRollback(async (tx) => {
      await createPostIt(tx, { userId: "test-user-1", text: "First" });
      const postItsList = (await listQuickLists(tx, "test-user-1")).find((list) => list.isPostIts)!;

      const item = await addQuickListItem(tx, { userId: "test-user-1", quickListId: postItsList.id, id: ITEM_ID, text: "Call mom" });
      await addQuickListItem(tx, { userId: "test-user-1", quickListId: postItsList.id, id: ITEM_ID, text: "Call mom" });

      expect(item?.id).toBe(ITEM_ID);
      expect((await listPostIts(tx, "test-user-1")).map((postIt) => postIt.text)).toEqual(["First", "Call mom"]);
    });
  });
});

describe("setQuickListItemDone", () => {
  it("ticks an item off or back on, the same however often it's sent", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });
      const item = await addQuickListItem(tx, { userId: "test-user-1", quickListId: list.id, text: "Milk" });

      await setQuickListItemDone(tx, { userId: "test-user-1", itemId: item!.id, done: true });
      const twice = await setQuickListItemDone(tx, { userId: "test-user-1", itemId: item!.id, done: true });
      expect(twice).toMatchObject({ done: true, doneAt: expect.any(Date) });

      expect(await setQuickListItemDone(tx, { userId: "test-user-1", itemId: item!.id, done: false })).toMatchObject({
        done: false,
        doneAt: null,
      });
    });
  });

  it("returns null for another user's item", async () => {
    await withRollback(async (tx) => {
      const list = await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });
      const item = await addQuickListItem(tx, { userId: "test-user-2", quickListId: list.id, text: "Milk" });

      expect(await setQuickListItemDone(tx, { userId: "test-user-1", itemId: item!.id, done: true })).toBeNull();
    });
  });
});

describe("listQuickListsWithItems", () => {
  it("gives every list, most recently opened first, with all its items in the order added", async () => {
    await withRollback(async (tx) => {
      const groceries = await createQuickList(tx, { userId: "test-user-1", name: "Groceries" });
      const packing = await createQuickList(tx, { userId: "test-user-1", name: "Packing" });
      await createQuickList(tx, { userId: "test-user-2", name: "Theirs" });
      for (const text of ["Milk", "Eggs", "Bread"]) {
        await addQuickListItem(tx, { userId: "test-user-1", quickListId: groceries.id, text });
      }
      await markQuickListOpened(tx, { userId: "test-user-1", quickListId: groceries.id });

      const lists = await listQuickListsWithItems(tx, "test-user-1");

      expect(lists.map((list) => list.name)).toEqual(["Groceries", "Packing"]);
      expect(lists[0].items.map((item) => item.text)).toEqual(["Milk", "Eggs", "Bread"]);
      expect(lists[0]).toEqual({
        id: groceries.id,
        name: "Groceries",
        isPostIts: false,
        createdAt: expect.any(Date),
        lastOpenedAt: expect.any(Date),
        items: [
          { id: expect.any(String), text: "Milk", done: false },
          { id: expect.any(String), text: "Eggs", done: false },
          { id: expect.any(String), text: "Bread", done: false },
        ],
      });
      expect(packing.id).toBe(lists[1].id);
    });
  });
});
