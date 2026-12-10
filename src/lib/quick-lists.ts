import type { DbClient } from "./db";
import { createPostIt } from "./post-its";

// The "Post-its" list (isPostIts) mirrors the user's post-its; see
// src/lib/post-its.ts. Adding, rewording or deleting one of its items does
// the same to the item's post-it, and the list itself can't be deleted.

export async function createQuickList(
  client: DbClient,
  data: { userId: string; name: string },
) {
  return client.quickList.create({ data });
}

const RECENTLY_OPENED_FIRST = [{ lastOpenedAt: "desc" as const }, { createdAt: "desc" as const }];

export async function listQuickLists(client: DbClient, userId: string) {
  return client.quickList.findMany({ where: { userId }, orderBy: RECENTLY_OPENED_FIRST });
}

/** Every list, most recently opened first, with its first two items (the "More" page). */
export async function listQuickListPreviews(client: DbClient, userId: string) {
  return client.quickList.findMany({
    where: { userId },
    orderBy: RECENTLY_OPENED_FIRST,
    include: { items: { orderBy: { createdAt: "asc" }, take: 2 } },
  });
}

export async function markQuickListOpened(
  client: DbClient,
  params: { userId: string; quickListId: string },
) {
  await client.quickList.updateMany({
    where: { id: params.quickListId, userId: params.userId },
    data: { lastOpenedAt: new Date() },
  });
}

export async function getQuickListDetail(
  client: DbClient,
  params: { userId: string; quickListId: string },
) {
  return client.quickList.findFirst({
    where: { id: params.quickListId, userId: params.userId },
    include: { items: { orderBy: { createdAt: "asc" } } },
  });
}

export async function updateQuickList(
  client: DbClient,
  params: { userId: string; quickListId: string; name: string },
) {
  const list = await client.quickList.findFirst({
    where: { id: params.quickListId, userId: params.userId },
  });
  if (!list) return null;

  return client.quickList.update({
    where: { id: list.id },
    data: { name: params.name },
  });
}

/** Deletes a list and its items; returns null for the Post-its list or another user's. */
export async function deleteQuickList(
  client: DbClient,
  params: { userId: string; quickListId: string },
) {
  const list = await client.quickList.findFirst({
    where: { id: params.quickListId, userId: params.userId, isPostIts: false },
  });
  if (!list) return null;

  await client.quickList.delete({ where: { id: list.id } });
  return list;
}

export async function addQuickListItem(
  client: DbClient,
  params: { userId: string; quickListId: string; text: string },
) {
  const list = await client.quickList.findFirst({
    where: { id: params.quickListId, userId: params.userId },
  });
  if (!list) return null;

  // On the Post-its list, a new item is a new post-it.
  if (list.isPostIts) {
    const postIt = await createPostIt(client, { userId: params.userId, text: params.text });
    return client.quickListItem.findUnique({ where: { postItId: postIt.id } });
  }

  return client.quickListItem.create({
    data: { quickListId: params.quickListId, text: params.text },
  });
}

export async function toggleQuickListItem(
  client: DbClient,
  params: { userId: string; itemId: string },
) {
  const item = await client.quickListItem.findFirst({
    where: { id: params.itemId, quickList: { userId: params.userId } },
  });
  if (!item) return null;

  return client.quickListItem.update({
    where: { id: item.id },
    data: { done: !item.done, doneAt: !item.done ? new Date() : null },
  });
}

/** Fixes or rewords an item; returns null if it isn't this user's. */
export async function updateQuickListItemText(
  client: DbClient,
  params: { userId: string; itemId: string; text: string },
) {
  const item = await client.quickListItem.findFirst({
    where: { id: params.itemId, quickList: { userId: params.userId } },
  });
  if (!item) return null;

  if (item.postItId) {
    await client.postIt.update({ where: { id: item.postItId }, data: { text: params.text } });
  }
  return client.quickListItem.update({
    where: { id: item.id },
    data: { text: params.text },
  });
}

/** Removes one item (and its post-it, if it has one); returns null if it isn't this user's. */
export async function deleteQuickListItem(
  client: DbClient,
  params: { userId: string; itemId: string },
) {
  const item = await client.quickListItem.findFirst({
    where: { id: params.itemId, quickList: { userId: params.userId } },
  });
  if (!item) return null;

  const deleted = await client.quickListItem.delete({ where: { id: item.id } });
  if (item.postItId) await client.postIt.delete({ where: { id: item.postItId } });
  return deleted;
}

export async function countOpenQuickListItems(client: DbClient, userId: string) {
  return client.quickListItem.count({
    where: { done: false, quickList: { userId } },
  });
}
