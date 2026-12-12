"use client";

import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { findIntentionColor, INTENTION_COLORS } from "@/lib/intention-colors";
import { CreateIntentionSchema } from "@/lib/intention-schemas";

/**
 * The new and edit intention form. It checks its fields here with the
 * server's own rules, then hands them on to save in the background.
 */
export function IntentionForm({
  onSave,
  heading,
  submitLabel,
  initialValues,
}: {
  /** color is null for none. */
  onSave: (intention: { name: string; color: string | null }) => void;
  heading: string;
  submitLabel: string;
  initialValues?: { name: string; color: string | null };
}) {
  const [errors, setErrors] = useState<{ name?: string[]; color?: string[] }>({});

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);
        const checked = CreateIntentionSchema.safeParse({
          name: formData.get("name"),
          color: String(formData.get("color") ?? "") || undefined,
        });
        if (!checked.success) return setErrors(z.flattenError(checked.error).fieldErrors);
        setErrors({});
        onSave({ name: checked.data.name, color: checked.data.color ?? null });
        form.reset();
      }}
      className="flex flex-col gap-3 rounded border p-4"
    >
      <h2 className="text-lg font-medium">{heading}</h2>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          placeholder="e.g. Health"
          defaultValue={initialValues?.name}
          required
        />
        {errors.name && <p className="text-sm text-red-600">{errors.name[0]}</p>}
      </div>

      <ColorPicker defaultKey={findIntentionColor(initialValues?.color ?? null)?.key ?? ""} />
      {errors.color && <p className="text-sm text-red-600">{errors.color[0]}</p>}

      <Button type="submit">{submitLabel}</Button>
    </form>
  );
}

const SWATCH_CLASSES =
  "flex h-7 w-7 items-center justify-center rounded-full border border-black/10 ring-offset-2 ring-offset-background peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring";

/**
 * Google Calendar's event colors as round swatches (radio buttons under
 * the hood), plus "None". Events with this intention take the color, in
 * the app and in Google Calendar.
 */
function ColorPicker({ defaultKey }: { defaultKey: string }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">Color (optional)</legend>
      <ColorSwatches defaultKey={defaultKey} />
      <p className="text-xs text-muted-foreground">
        Events with this intention show in this color, here and in Google Calendar.
      </p>
    </fieldset>
  );
}

/**
 * The round swatches themselves, as radio buttons named "color" ("" for
 * none). Used by the form above and by the color dot on the intentions list.
 */
export function ColorSwatches({ defaultKey }: { defaultKey: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <label title="None" className="cursor-pointer">
        <input
          type="radio"
          name="color"
          value=""
          defaultChecked={defaultKey === ""}
          className="peer sr-only"
        />
        <span className={`${SWATCH_CLASSES} bg-background text-xs text-muted-foreground`}>
          <span aria-hidden>/</span>
          <span className="sr-only">None</span>
        </span>
      </label>
      {INTENTION_COLORS.map((color) => (
        <label key={color.key} title={color.name} className="cursor-pointer">
          <input
            type="radio"
            name="color"
            value={color.key}
            defaultChecked={defaultKey === color.key}
            className="peer sr-only"
          />
          <span className={SWATCH_CLASSES} style={{ backgroundColor: color.hex }}>
            <span className="sr-only">{color.name}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
