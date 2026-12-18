import type React from "react";
import type { SettingsTemplateProps } from "./SettingsTemplate.types";

export const SettingsTemplate: React.FC<SettingsTemplateProps> = ({ title, navLabel, sections }) => (
  <section className="flex flex-col gap-6">
    <h1 className="font-display text-3xl font-bold">{title}</h1>
    <div className="flex flex-col gap-6 md:flex-row md:gap-10">
      <nav aria-label={navLabel} className="md:w-[200px] md:shrink-0">
        <ul className="flex flex-col gap-1">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="flex min-h-11 items-center rounded-xl px-3 font-semibold text-ink hover:bg-brand-wash focus-visible:outline-2 focus-visible:outline-sky"
              >
                {section.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        {sections.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="flex scroll-mt-6 flex-col gap-4">
            <h2 id={`${section.id}-title`} className="font-display text-xl font-bold">
              {section.title}
            </h2>
            {section.children}
          </section>
        ))}
      </div>
    </div>
  </section>
);
