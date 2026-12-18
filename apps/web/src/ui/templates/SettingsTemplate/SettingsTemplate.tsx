"use client";

import type React from "react";
import { panelDomId, tabDomId } from "@/ui/helpers/settings-tabs";
import { useSettingsTabs } from "@/ui/hooks/useSettingsTabs";
import type { SettingsTemplateProps } from "./SettingsTemplate.types";

export const SettingsTemplate: React.FC<SettingsTemplateProps> = ({ title, navLabel, sections }) => {
  const tabs = useSettingsTabs(sections.map((section) => section.id));
  const active = sections.find((section) => section.id === tabs.selectedId);

  return (
    <section className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <div role="tablist" aria-label={navLabel} className="flex gap-1 overflow-x-auto border-b border-rule">
        {sections.map((section) => {
          const selected = section.id === active?.id;
          return (
            <button
              key={section.id}
              type="button"
              role="tab"
              id={tabDomId(section.id)}
              aria-selected={selected}
              aria-controls={panelDomId(section.id)}
              tabIndex={selected ? 0 : -1}
              onClick={() => tabs.select(section.id)}
              onKeyDown={(event) => tabs.onKeyDown(event, section.id)}
              className={`min-h-11 whitespace-nowrap px-3 focus-visible:outline-2 focus-visible:outline-sky ${selected ? "border-b-2 border-ink font-semibold text-ink" : "text-ink-soft"}`}
            >
              {section.title}
            </button>
          );
        })}
      </div>
      {active ? (
        <div role="tabpanel" id={panelDomId(active.id)} aria-labelledby={tabDomId(active.id)} className="flex min-w-0 flex-col gap-4">
          <h2 className="font-display text-xl font-bold">{active.title}</h2>
          {active.children}
        </div>
      ) : null}
    </section>
  );
};
