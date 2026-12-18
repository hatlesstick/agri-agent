import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "@/ui/atoms/Switch";

describe("Switch", () => {
  it("exposes its state to assistive tech", () => {
    render(<Switch id="alerts" checked onCheckedChange={() => {}} />);
    const toggle = screen.getByRole("switch");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });

  it("reports the opposite state when clicked", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch id="alerts" checked onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("switch"));
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it("does not change when disabled", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch id="alerts" checked={false} disabled onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("switch"));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
