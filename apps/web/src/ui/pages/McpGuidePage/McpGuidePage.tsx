"use client";

import type React from "react";
import { AppShell } from "@/ui/templates/AppShell";
import { useT } from "@/ui/hooks/useT";

const MCP_URL = "https://agri-agent-m.vercel.app/mcp";
const CLAUDE_CODE_COMMAND = `claude mcp add --transport http agri ${MCP_URL}`;

const STEPS = ["step1", "step2", "step3", "step4", "step5"] as const;

const GuideBody: React.FC = () => {
  const t = useT();
  return (
    <section className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold">{t("mcp.guide.title")}</h1>
        <p className="text-ink-soft">{t("mcp.guide.intro")}</p>
        <p className="rounded-2xl border border-rule bg-surface p-4 text-sm">{t("mcp.guide.status")}</p>
      </header>
      {STEPS.map((step) => (
        <article key={step} className="flex flex-col gap-2 rounded-[20px] border border-rule bg-surface p-4">
          <h2 className="font-display text-lg font-bold">{t(`mcp.guide.${step}.title`)}</h2>
          <p className="text-ink-soft">{t(`mcp.guide.${step}.body`)}</p>
          {step === "step1" && (
            <pre className="overflow-x-auto rounded-xl bg-brand-wash p-3 text-sm">
              <code>{MCP_URL}</code>
            </pre>
          )}
          {step === "step2" && (
            <pre className="overflow-x-auto rounded-xl bg-brand-wash p-3 text-sm">
              <code>{CLAUDE_CODE_COMMAND}</code>
            </pre>
          )}
        </article>
      ))}
      <article className="flex flex-col gap-2 rounded-[20px] border border-rule bg-surface p-4">
        <h2 className="font-display text-lg font-bold">{t("mcp.guide.trouble.title")}</h2>
        <ul className="list-disc pl-5 text-ink-soft">
          <li>{t("mcp.guide.trouble.signin")}</li>
          <li>{t("mcp.guide.trouble.fields")}</li>
          <li>{t("mcp.guide.trouble.anon")}</li>
        </ul>
      </article>
    </section>
  );
};

export const McpGuidePage: React.FC = () => <AppShell main={<GuideBody />} chat={null} />;
