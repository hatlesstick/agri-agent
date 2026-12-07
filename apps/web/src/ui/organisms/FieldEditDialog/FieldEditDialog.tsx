"use client";

import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { FieldEdit } from "@agri/shared/contracts";
import { useT } from "@/ui/hooks/useT";
import { Button } from "@/ui/atoms/Button";
import { Spinner } from "@/ui/atoms/Spinner";
import type { FieldEditDialogProps } from "./FieldEditDialog.types";

const INPUT = "min-h-11 w-full rounded-xl border border-rule bg-surface px-3 text-sm text-ink";

function FieldEditForm({ field, saving, error, onSave, onClose }: Omit<FieldEditDialogProps, "field"> & { field: NonNullable<FieldEditDialogProps["field"]> }) {
  const t = useT();
  const [name, setName] = useState(field.name);
  const [crop, setCrop] = useState(field.crop ?? "");
  const [area, setArea] = useState(field.areaHa === null ? "" : String(field.areaHa));
  const [notes, setNotes] = useState(field.notes ?? "");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const edit: FieldEdit = {
      name: name.trim(),
      crop: crop.trim() || null,
      areaHa: area.trim() || null,
      notes: notes.trim() || null,
    };
    onSave(edit);
  }

  return (
    <form onSubmit={submit} aria-busy={saving} className="flex flex-col gap-4">
      <h2 className="font-display text-lg font-bold">{t("fields.editTitle")}</h2>
      <fieldset disabled={saving} className="contents">
      <label className="flex flex-col gap-1 text-sm">
        {t("fields.field.name")}
        <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={INPUT} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("fields.field.crop")}
        <input maxLength={60} value={crop} onChange={(event) => setCrop(event.target.value)} className={INPUT} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("fields.field.area")}
        <input inputMode="decimal" value={area} onChange={(event) => setArea(event.target.value)} className={INPUT} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("fields.field.notes")}
        <textarea maxLength={1000} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} className="w-full rounded-xl border border-rule bg-surface px-3 py-2 text-sm text-ink" />
      </label>
      </fieldset>
      {error === "name_taken" && <p role="alert" className="text-sm text-stop">{t("fields.error.nameTaken")}</p>}
      {error === "failed" && <p role="alert" className="text-sm text-stop">{t("fields.error.save")}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="quiet" onClick={onClose} disabled={saving} className="min-h-11 px-3 text-sm">{t("chat.cancel")}</Button>
        <Button type="submit" variant="primary" disabled={saving} className="min-h-11 gap-2 px-4 text-sm disabled:opacity-100">
          {saving && <Spinner />}
          {saving ? t("fields.saving") : t("fields.save")}
        </Button>
      </div>
    </form>
  );
}

export const FieldEditDialog: React.FC<FieldEditDialogProps> = ({ field, saving, error, onSave, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (field && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    if (!field && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [field]);
  return (
    <dialog ref={dialogRef} onClose={onClose} className="m-auto w-[min(92vw,420px)] rounded-2xl border border-rule bg-surface p-5 text-ink backdrop:bg-ink/40">
      {field && <FieldEditForm key={field.id} field={field} saving={saving} error={error} onSave={onSave} onClose={onClose} />}
    </dialog>
  );
};
