import type { DbClient } from "./db";

// Every post-it also shows as an item on the user's "Post-its" quick list,
// and the two stay in sync: making, rewording or deleting either one does
// the same to the other. Dropping a post-it onto the calendar is different:
// the post-it goes, but its item stays on the list, checked off.

export const POST_ITS_LIST_NAME = "Post-its";

/** The user's "Post-its" quick list, made the first time it's needed. */
export async function findOrCreatePostItsList(client: DbClient, userId: string) {
  const list = await client.quickList.findFirst({ where: { userId, isPostIts: true } });
  return list ?? client.quickList.create({ data: { userId, name: POST_ITS_LIST_NAME, isPostIts: true } });
}

/** Adds a post-it at the end of the board, and its item (with `itemId`, if given) to the Post-its list. */
export async function createPostIt(
  client: DbClient,
  { itemId, ...data }: { userId: string; text: string; id?: string; itemId?: string },
) {
  // An id made in the browser: saving again returns the first copy.
  if (data.id) {
    const existing = await client.postIt.findFirst({ where: { id: data.id, userId: data.userId } });
    if (existing) return existing;
  }
  const last = await client.postIt.findFirst({
    where: { userId: data.userId },
    orderBy: { order: "desc" },
    select: { order: true },
  });
  const order = last ? last.order + 1 : 0;

  const postIt = await client.postIt.create({ data: { ...data, order } });
  const list = await findOrCreatePostItsList(client, data.userId);
  await client.quickListItem.create({
    data: { id: itemId, quickListId: list.id, text: data.text, postItId: postIt.id },
  });
  return postIt;
}

export async function listPostIts(client: DbClient, userId: string) {
  return client.postIt.findMany({
    where: { userId },
    orderBy: { order: "asc" },
  });
}

export async function reorderPostIts(
  client: DbClient,
  params: { userId: string; orderedIds: string[] },
) {
  const owned = await client.postIt.findMany({
    where: { userId: params.userId, id: { in: params.orderedIds } },
    select: { id: true },
  });
  const ownedIds = new Set(owned.map((postIt) => postIt.id));
  const ordered = params.orderedIds.filter((id) => ownedIds.has(id));

  await Promise.all(
    ordered.map((id, index) => client.postIt.update({ where: { id }, data: { order: index } })),
  );
}

export async function updatePostItText(
  client: DbClient,
  params: { userId: string; postItId: string; text: string },
) {
  const postIt = await client.postIt.findFirst({
    where: { id: params.postItId, userId: params.userId },
  });
  if (!postIt) return null;

  await client.quickListItem.updateMany({ where: { postItId: postIt.id }, data: { text: params.text } });
  return client.postIt.update({ where: { id: postIt.id }, data: { text: params.text } });
}

/** Deletes a post-it, and its item on the Post-its list. */
export async function deletePostIt(
  client: DbClient,
  params: { userId: string; postItId: string },
) {
  const postIt = await client.postIt.findFirst({
    where: { id: params.postItId, userId: params.userId },
  });
  if (!postIt) return null;

  await client.quickListItem.deleteMany({ where: { postItId: postIt.id } });
  await client.postIt.delete({ where: { id: postIt.id } });
  return postIt;
}

/**
 * A post-it dropped onto the calendar has become an event: the post-it
 * goes, and its item stays on the Post-its list, checked off.
 */
export async function checkOffScheduledPostIt(
  client: DbClient,
  params: { userId: string; postItId: string },
) {
  const postIt = await client.postIt.findFirst({
    where: { id: params.postItId, userId: params.userId },
  });
  if (!postIt) return null;

  await client.quickListItem.updateMany({
    where: { postItId: postIt.id },
    data: { done: true, doneAt: new Date() },
  });
  // Deleting the post-it unlinks its item (onDelete: SetNull).
  await client.postIt.delete({ where: { id: postIt.id } });
  return postIt;
}

/**
 * Moves an item from another quick list onto the post-its (and so onto the
 * Post-its list). Items already on the Post-its list are left alone.
 */
export async function promoteQuickListItemToPostIt(
  client: DbClient,
  params: { userId: string; itemId: string },
) {
  const item = await client.quickListItem.findFirst({
    where: { id: params.itemId, quickList: { userId: params.userId, isPostIts: false } },
  });
  if (!item) return null;

  const postIt = await createPostIt(client, { userId: params.userId, text: item.text });
  await client.quickListItem.delete({ where: { id: item.id } });

  return postIt;
}
