import type { ReactNode } from "react";

export type SettingsSection = { id: string; title: string; children: ReactNode };

export type SettingsTemplateProps = { title: string; navLabel: string; sections: SettingsSection[] };
