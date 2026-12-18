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
    className="inline-flex min-h-11 min-w-14 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky disabled:opacity-50"
  >
    <span
      aria-hidden="true"
      className={`relative flex h-6 w-11 items-center rounded-full border transition-colors motion-reduce:transition-none ${checked ? "border-ink bg-ink" : "border-rule bg-surface"}`}
    >
      <span
        className={`block size-4 rounded-full transition-transform motion-reduce:transition-none ${checked ? "translate-x-5 bg-paper" : "translate-x-1 bg-ink-soft"}`}
      />
    </span>
  </button>
);
