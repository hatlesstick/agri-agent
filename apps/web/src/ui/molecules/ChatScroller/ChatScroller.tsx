"use client";

import type React from "react";
import { useEffect, useRef } from "react";
import type { ChatScrollerProps } from "./ChatScroller.types";

type Edges = { first: unknown; last: unknown; height: number };

function keyOf(item: unknown): unknown {
  return item && typeof item === "object" && "id" in item ? item.id : item;
}

export const ChatScroller: React.FC<ChatScrollerProps> = ({ children, watch, hasOlder = false, onReachTop }) => {
  const ref = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const edges = useRef<Edges | null>(null);

  useEffect(() => {
    const area = ref.current;
    if (!area) return;
    const items = Array.isArray(watch) ? watch : [];
    const first = keyOf(items[0]);
    const last = keyOf(items.at(-1));
    const previous = edges.current;
    const olderAddedAbove = previous !== null && previous.first !== first && previous.last === last;
    if (olderAddedAbove) area.scrollTop += area.scrollHeight - previous.height;
    else area.scrollTop = area.scrollHeight;
    edges.current = { first, last, height: area.scrollHeight };
  }, [watch]);

  useEffect(() => {
    const sentinel = topRef.current;
    if (!sentinel || !hasOlder || !onReachTop || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onReachTop();
      },
      { root: ref.current },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasOlder, onReachTop]);

  return (
    <div ref={ref} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-3 [scrollbar-gutter:stable] [scrollbar-width:thin]">
      <div ref={topRef} aria-hidden className="h-px" />
      {children}
    </div>
  );
};
