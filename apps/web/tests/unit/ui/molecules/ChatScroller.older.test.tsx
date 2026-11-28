import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatScroller } from "@/ui/molecules/ChatScroller";

const message = (id: string) => ({ id, role: "user", parts: [] });

function areaOf(text: string): HTMLElement {
  const area = screen.getByText(text).parentElement;
  if (!area) throw new Error("no scroll area");
  return area as HTMLElement;
}

describe("ChatScroller with older messages", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the reading position when older messages are added above", () => {
    const { rerender } = render(
      <ChatScroller watch={[message("m2"), message("m3")]}>
        <p>сповіщення</p>
      </ChatScroller>,
    );
    const area = areaOf("сповіщення");
    Object.defineProperty(area, "scrollHeight", { configurable: true, value: 500 });
    rerender(
      <ChatScroller watch={[message("m2"), message("m3")]}>
        <p>сповіщення</p>
      </ChatScroller>,
    );
    area.scrollTop = 120;
    Object.defineProperty(area, "scrollHeight", { configurable: true, value: 600 });
    rerender(
      <ChatScroller watch={[message("m1"), message("m2"), message("m3")]}>
        <p>сповіщення</p>
      </ChatScroller>,
    );
    expect(area.scrollTop).toBe(220);
  });

  it("scrolls to the bottom when a newer message is added", () => {
    const { rerender } = render(
      <ChatScroller watch={[message("m1")]}>
        <p>сповіщення</p>
      </ChatScroller>,
    );
    const area = areaOf("сповіщення");
    Object.defineProperty(area, "scrollHeight", { configurable: true, value: 700 });
    rerender(
      <ChatScroller watch={[message("m1"), message("m2")]}>
        <p>сповіщення</p>
      </ChatScroller>,
    );
    expect(area.scrollTop).toBe(700);
  });

  it("asks for older messages when the top becomes visible and older ones exist", () => {
    let report: IntersectionObserverCallback = () => {};
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          report = callback;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    const onReachTop = vi.fn();
    render(
      <ChatScroller watch={[message("m1")]} hasOlder onReachTop={onReachTop}>
        <p>сповіщення</p>
      </ChatScroller>,
    );
    expect(observe).toHaveBeenCalled();
    report([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(onReachTop).toHaveBeenCalledTimes(1);
  });

  it("does not watch the top when there are no older messages", () => {
    const observe = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = observe;
        disconnect = vi.fn();
      },
    );
    render(
      <ChatScroller watch={[message("m1")]} hasOlder={false} onReachTop={vi.fn()}>
        <p>сповіщення</p>
      </ChatScroller>,
    );
    expect(observe).not.toHaveBeenCalled();
  });
});
