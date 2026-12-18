import type React from "react";
import type { SettingRowProps } from "./SettingRow.types";

export const SettingRow: React.FC<SettingRowProps> = ({ label, children }) => (
  <div className="flex min-h-11 items-center justify-between gap-3">
    <span className="text-sm">{label}</span>
    {children}
  </div>
);
