import type { AlertSettings } from "@agri/shared/contracts";

export type AlertSettingsFormProps = {
  settings: AlertSettings;
  saving: boolean;
  saved: boolean;
  saveFailed: boolean;
  onSave: (settings: AlertSettings) => void;
};
