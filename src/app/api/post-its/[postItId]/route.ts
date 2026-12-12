import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { db } from "@/lib/db";
import { CreatePostItSchema } from "@/lib/post-it-schemas";
import { deletePostIt, updatePostItText } from "@/lib/post-its";

const PostItIdSchema = z.object({ postItId: z.string().min(1) });

/** New text, for the post-it and its item on the Post-its list. */
export const PATCH = apiRoute({
  input: CreatePostItSchema.and(PostItIdSchema),
  forgets: ["postIts", "quickLists"],
  handle: async ({ userId, input: { postItId, text } }) =>
    orNotFound(await updatePostItText(db, { userId, postItId, text }), "That post-it"),
});

/** Deletes the post-it, and its item on the Post-its list. */
export const DELETE = apiRoute({
  input: PostItIdSchema,
  forgets: ["postIts", "quickLists"],
  handle: async ({ userId, input: { postItId } }) =>
    orNotFound(await deletePostIt(db, { userId, postItId }), "That post-it"),
});
