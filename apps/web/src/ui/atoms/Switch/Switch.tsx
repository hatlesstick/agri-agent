import type React from "react";
import type { SwitchProps } from "./Switch.types";

export const Switch: React.FC<SwitchProps> = ({ id, checked, onCheckedChange, describedBy, disabled = false }) => (
  <button
    type="button"
    role="switch"
    id={id}
    aria-checked={checked}
    aria-describedby={describedBy}
    disabled={disabled}
    onClick={() => onCheckedChange(!checked)}
    className="relative inline-flex h-11 w-16 shrink-0 items-center rounded-full border border-rule p-1 transition-colors aria-checked:border-ink aria-checked:bg-brand-wash bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky disabled:opacity-50"
  >
    <span
      aria-hidden="true"
      className={`block size-8 rounded-full bg-ink transition-transform motion-reduce:transition-none ${checked ? "translate-x-5" : "translate-x-0"}`}
    />
  </button>
);
