"use server";

import { AddAffirmationSchema } from "@/lib/affirmation-schemas";
import { addAffirmation, deleteAffirmation, updateAffirmationText } from "@/lib/affirmations";
import { getCurrentUserId } from "@/lib/auth";
import { forgetStoredAfterSave } from "@/lib/stored-results";
import { db } from "@/lib/db";

export async function addAffirmationAction(formData: FormData) {
  const validated = AddAffirmationSchema.safeParse({ text: formData.get("text") });
  if (!validated.success) return;

  const userId = await getCurrentUserId();
  await addAffirmation(db, { userId, text: validated.data.text });

  forgetStoredAfterSave(userId, ["affirmations"]);
}

export async function deleteAffirmationAction(affirmationId: string) {
  const userId = await getCurrentUserId();
  await deleteAffirmation(db, { userId, affirmationId });

  forgetStoredAfterSave(userId, ["affirmations"]);
}

export async function updateAffirmationTextAction(affirmationId: string, formData: FormData) {
  const validated = AddAffirmationSchema.safeParse({ text: formData.get("text") });
  if (!validated.success) return;

  const userId = await getCurrentUserId();
  await updateAffirmationText(db, { userId, affirmationId, text: validated.data.text });

  forgetStoredAfterSave(userId, ["affirmations"]);
}
