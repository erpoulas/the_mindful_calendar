import { describe, expect, it } from "vitest";
import { withRollback } from "@/test/withRollback";
import type { DbClient } from "@/lib/db";
import {
  checkOffScheduledPostIt,
  createPostIt,
  deletePostIt,
  listPostIts,
  promoteQuickListItemToPostIt,
  updatePostItText,
} from "@/lib/post-its";
import {
  addQuickListItem,
  createQuickList,
  deleteQuickList,
  deleteQuickListItem,
  getQuickListDetail,
  listQuickLists,
  updateQuickListItemText,
} from "@/lib/quick-lists";

const userId = "test-user-1";

async function postItsListItems(tx: DbClient) {
  const list = await tx.quickList.findFirst({ where: { userId, isPostIts: true } });
  if (!list) return [];
  return tx.quickListItem.findMany({ where: { quickListId: list.id }, orderBy: { createdAt: "asc" } });
}

describe("the Post-its quick list", () => {
  it("is made with the first post-it, and gets an item for each post-it", async () => {
    await withRollback(async (tx) => {
      const walk = await createPostIt(tx, { userId, text: "Walk" });
      const stamps = await createPostIt(tx, { userId, text: "Buy stamps" });

      const lists = await tx.quickList.findMany({ where: { userId, isPostIts: true } });
      expect(lists).toHaveLength(1);
      expect(lists[0].name).toBe("Post-its");
      expect((await postItsListItems(tx)).map(({ text, postItId, done }) => ({ text, postItId, done }))).toEqual([
        { text: "Walk", postItId: walk.id, done: false },
        { text: "Buy stamps", postItId: stamps.id, done: false },
      ]);
    });
  });

  it("comes before the user's other lists", async () => {
    await withRollback(async (tx) => {
      await createQuickList(tx, { userId, name: "Groceries" });
      await createPostIt(tx, { userId, text: "Walk" });

      expect((await listQuickLists(tx, userId)).map((list) => list.name)).toEqual(["Post-its", "Groceries"]);
    });
  });

  it("makes a post-it when an item is typed onto it", async () => {
    await withRollback(async (tx) => {
      await createPostIt(tx, { userId, text: "Walk" });
      const [{ quickListId }] = await postItsListItems(tx);

      const item = await addQuickListItem(tx, { userId, quickListId, text: "Call mum" });

      const postIts = await listPostIts(tx, userId);
      expect(postIts.map((postIt) => postIt.text)).toEqual(["Walk", "Call mum"]);
      expect(item?.postItId).toBe(postIts[1].id);
      expect(await postItsListItems(tx)).toHaveLength(2);
    });
  });

  it("leaves items on other lists alone", async () => {
    await withRollback(async (tx) => {
      const groceries = await createQuickList(tx, { userId, name: "Groceries" });

      await addQuickListItem(tx, { userId, quickListId: groceries.id, text: "Milk" });

      expect(await listPostIts(tx, userId)).toEqual([]);
    });
  });

  it("rewords the item when its post-it is reworded, and the other way round", async () => {
    await withRollback(async (tx) => {
      const postIt = await createPostIt(tx, { userId, text: "Walk" });

      await updatePostItText(tx, { userId, postItId: postIt.id, text: "Walk the dog" });
      const [item] = await postItsListItems(tx);
      expect(item.text).toBe("Walk the dog");

      await updateQuickListItemText(tx, { userId, itemId: item.id, text: "Walk the dog twice" });
      expect((await listPostIts(tx, userId))[0].text).toBe("Walk the dog twice");
    });
  });

  it("deletes the item when its post-it is deleted", async () => {
    await withRollback(async (tx) => {
      const postIt = await createPostIt(tx, { userId, text: "Walk" });

      await deletePostIt(tx, { userId, postItId: postIt.id });

      expect(await postItsListItems(tx)).toEqual([]);
    });
  });

  it("deletes the post-it when its item is deleted by hand", async () => {
    await withRollback(async (tx) => {
      await createPostIt(tx, { userId, text: "Walk" });
      const [item] = await postItsListItems(tx);

      await deleteQuickListItem(tx, { userId, itemId: item.id });

      expect(await listPostIts(tx, userId)).toEqual([]);
    });
  });

  it("checks the item off, and keeps it, when its post-it is dropped onto the calendar", async () => {
    await withRollback(async (tx) => {
      const postIt = await createPostIt(tx, { userId, text: "Walk" });

      await checkOffScheduledPostIt(tx, { userId, postItId: postIt.id });

      expect(await listPostIts(tx, userId)).toEqual([]);
      const [item] = await postItsListItems(tx);
      expect(item).toMatchObject({ text: "Walk", done: true, postItId: null });
      expect(item.doneAt).toBeInstanceOf(Date);

      // Deleting the checked-off item later is fine: it has no post-it left.
      await deleteQuickListItem(tx, { userId, itemId: item.id });
      expect(await postItsListItems(tx)).toEqual([]);
    });
  });

  it("only checks off this user's post-its", async () => {
    await withRollback(async (tx) => {
      const theirs = await createPostIt(tx, { userId: "test-user-2", text: "Theirs" });

      expect(await checkOffScheduledPostIt(tx, { userId, postItId: theirs.id })).toBeNull();
      expect(await listPostIts(tx, "test-user-2")).toHaveLength(1);
    });
  });

  it("can't be deleted, though other lists can", async () => {
    await withRollback(async (tx) => {
      await createPostIt(tx, { userId, text: "Walk" });
      const [{ quickListId }] = await postItsListItems(tx);
      const groceries = await createQuickList(tx, { userId, name: "Groceries" });

      expect(await deleteQuickList(tx, { userId, quickListId })).toBeNull();
      expect(await getQuickListDetail(tx, { userId, quickListId })).not.toBeNull();
      expect(await deleteQuickList(tx, { userId, quickListId: groceries.id })).not.toBeNull();
    });
  });

  it("gets an item moved over from another list as a new post-it", async () => {
    await withRollback(async (tx) => {
      const groceries = await createQuickList(tx, { userId, name: "Groceries" });
      const milk = await addQuickListItem(tx, { userId, quickListId: groceries.id, text: "Milk" });

      await promoteQuickListItemToPostIt(tx, { userId, itemId: milk!.id });

      const [postIt] = await listPostIts(tx, userId);
      expect((await postItsListItems(tx)).map(({ text, postItId }) => ({ text, postItId }))).toEqual([
        { text: "Milk", postItId: postIt.id },
      ]);
    });
  });

  it("doesn't move its own items onto the post-its again", async () => {
    await withRollback(async (tx) => {
      await createPostIt(tx, { userId, text: "Walk" });
      const [item] = await postItsListItems(tx);

      expect(await promoteQuickListItemToPostIt(tx, { userId, itemId: item.id })).toBeNull();
      expect(await listPostIts(tx, userId)).toHaveLength(1);
    });
  });
});
