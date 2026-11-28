"use client";

import type React from "react";
import { FieldTable } from "@/ui/organisms/FieldTable";
import { AppShell } from "@/ui/templates/AppShell";
import { AccountPanel } from "@/ui/organisms/AccountPanel";
import { ChatPanel } from "@/ui/organisms/ChatPanel";
import { QueryProvider } from "@/ui/organisms/QueryProvider";
import { useFieldList } from "@/ui/hooks/useFieldList";
import { useT } from "@/ui/hooks/useT";
import { FieldEditDialog } from "@/ui/organisms/FieldEditDialog";
import type { FieldRow } from "@/ui/organisms/FieldTable/FieldTable.types";
import type { FieldEdit } from "@agri/shared/contracts";
import { useState } from "react";
import { FieldRequestError } from "@/ui/queries/field-queries";

const FieldsBody: React.FC = () => {
  const t = useT();
  const fields = useFieldList();
  const [editing, setEditing] = useState<FieldRow | null>(null);
  const saveError = fields.saveError instanceof FieldRequestError ? (fields.saveError.status === 409 ? "name_taken" : "failed") : null;
  async function save(edit: FieldEdit) {
    if (!editing) return;
    try {
      await fields.save(editing.id, edit);
      setEditing(null);
      fields.resetSaveError();
    } catch {
      return;
    }
  }
  return (
    <AppShell
      main={
        <section className="flex flex-col gap-4">
          <h1 className="font-display text-3xl font-bold">{t("fields.title")}</h1>
          <FieldTable fields={fields.fields} loading={fields.loading} failed={fields.failed} onEdit={setEditing} />
          <FieldEditDialog
            field={editing}
            saving={fields.saving}
            error={saveError}
            onSave={(edit) => void save(edit)}
            onClose={() => {
              setEditing(null);
              fields.resetSaveError();
            }}
          />
        </section>
      }
      account={<AccountPanel />}
      chat={<ChatPanel />}
    />
  );
};

export const FieldsPage: React.FC = () => (
  <QueryProvider>
    <FieldsBody />
  </QueryProvider>
);
