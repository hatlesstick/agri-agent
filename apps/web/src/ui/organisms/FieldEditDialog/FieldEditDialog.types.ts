import type { FieldEdit } from "@agri/shared/contracts";
import type { FieldRow } from "@/ui/organisms/FieldTable/FieldTable.types";

export type FieldEditDialogProps = {
  field: FieldRow | null;
  saving: boolean;
  error: "name_taken" | "failed" | null;
  onSave: (edit: FieldEdit) => void;
  onClose: () => void;
};
