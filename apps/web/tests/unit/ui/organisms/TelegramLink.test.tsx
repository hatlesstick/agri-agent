import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TelegramLink } from "@/ui/organisms/TelegramLink";

describe("TelegramLink", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("issues a code and shows the command to send to the bot", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ code: "ABC23DEF", expiresAt: "2026-12-04T12:10:00.000Z" }), { status: 201, headers: { "content-type": "application/json" } })));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <TelegramLink />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Прив'язати Telegram" }));
    await waitFor(() => expect(screen.getByText("/link ABC23DEF")).toBeTruthy());
  });
});
