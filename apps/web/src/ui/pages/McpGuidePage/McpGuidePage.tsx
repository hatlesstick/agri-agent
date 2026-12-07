"use client";

import type React from "react";
import { AppShell } from "@/ui/templates/AppShell";
import { useT } from "@/ui/hooks/useT";

const MCP_COMMAND = "claude mcp add --transport http agri https://agri-agent-m.vercel.app/mcp";

const GuideBody: React.FC = () => {
  const t = useT();
  return (
    <section className="flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold">{t("mcp.guide.title")}</h1>
        <p className="text-ink-soft">{t("mcp.guide.intro")}</p>
      </header>
      <article className="flex flex-col gap-3 rounded-[20px] border border-rule bg-surface p-4">
        <h2 className="font-display text-lg font-bold">{t("mcp.guide.easy.title")}</h2>
        <p className="text-ink-soft">{t("mcp.guide.easy.body")}</p>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-brand-wash p-3 text-sm">
          <code>{t("mcp.guide.easy.prompt")}</code>
        </pre>
      </article>
      <article className="flex flex-col gap-3 rounded-[20px] border border-rule bg-surface p-4">
        <h2 className="font-display text-lg font-bold">{t("mcp.guide.manual.title")}</h2>
        <p>{t("mcp.guide.manual.step1")}</p>
        <pre className="overflow-x-auto rounded-xl bg-brand-wash p-3 text-sm">
          <code>{MCP_COMMAND}</code>
        </pre>
        <p className="text-ink-soft">{t("mcp.guide.manual.step2")}</p>
        <p className="text-ink-soft">{t("mcp.guide.manual.step3")}</p>
      </article>
      <article className="flex flex-col gap-2 rounded-[20px] border border-rule bg-surface p-4">
        <h2 className="font-display text-lg font-bold">{t("mcp.guide.desktop.title")}</h2>
        <p className="text-ink-soft">{t("mcp.guide.desktop.body")}</p>
      </article>
      <article className="flex flex-col gap-2 rounded-[20px] border border-rule bg-surface p-4">
        <h2 className="font-display text-lg font-bold">{t("mcp.guide.check.title")}</h2>
        <p className="text-ink-soft">{t("mcp.guide.check.body")}</p>
      </article>
      <article className="flex flex-col gap-2 rounded-[20px] border border-rule bg-surface p-4">
        <h2 className="font-display text-lg font-bold">{t("mcp.guide.safety.title")}</h2>
        <p className="text-ink-soft">{t("mcp.guide.safety.body")}</p>
      </article>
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
