import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { McpConnections } from "@/ui/organisms/McpConnections";

const data = { clients: [{ clientId: "claude", name: "Claude", connectedAt: "2026-12-01T09:00:00.000Z" }], keyCount: 2 };

function renderSection(overrides: Partial<Parameters<typeof McpConnections>[0]> = {}) {
  const props = { data, loading: false, pending: false, failed: false, locale: "en", onDisconnect: vi.fn(), onRevokeKeys: vi.fn(), ...overrides };
  render(<McpConnections {...props} />);
  return props;
}

describe("McpConnections", () => {
  it("lists the connected client and the number of personal keys", () => {
    renderSection();
    expect(screen.getByText("Claude")).toBeTruthy();
    expect(screen.getByText("Персональні ключі для скриптів: 2")).toBeTruthy();
  });

  it("asks before disconnecting a client and reports the client id", async () => {
    const props = renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Відключити" }));
    expect(props.onDisconnect).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Підтвердити" }));
    expect(props.onDisconnect).toHaveBeenCalledWith("claude");
  });

  it("asks before revoking all keys and can cancel", async () => {
    const props = renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Відкликати всі ключі" }));
    await userEvent.click(screen.getByRole("button", { name: "Скасувати" }));
    expect(props.onRevokeKeys).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Відкликати всі ключі" }));
    await userEvent.click(screen.getByRole("button", { name: "Підтвердити" }));
    expect(props.onRevokeKeys).toHaveBeenCalledOnce();
  });

  it("hides the key action when there are no keys", () => {
    renderSection({ data: { clients: [], keyCount: 0 } });
    expect(screen.getByText("Немає підключених клієнтів.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Відкликати всі ключі" })).toBeNull();
  });

  it("shows an alert when an update fails", () => {
    renderSection({ failed: true });
    expect(screen.getByRole("alert").textContent).toBe("Не вдалося оновити підключення. Спробуйте ще раз.");
  });
});
