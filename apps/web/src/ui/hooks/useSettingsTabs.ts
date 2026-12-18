"use client";

import { useSyncExternalStore, type KeyboardEvent } from "react";
import { hashTabId, nextTabId, tabDomId } from "@/ui/helpers/settings-tabs";

const TAB_CHANGE_EVENT = "agri-settings-tab-change";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  window.addEventListener(TAB_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(TAB_CHANGE_EVENT, onChange);
  };
};
const currentHash = () => window.location.hash;
const serverHash = () => "";

export function useSettingsTabs(sectionIds: string[]) {
  const hash = useSyncExternalStore(subscribe, currentHash, serverHash);
  const selectedId = hashTabId(sectionIds, hash) ?? sectionIds[0];

  function select(id: string) {
    window.history.replaceState(window.history.state, "", `#${id}`);
    window.dispatchEvent(new Event(TAB_CHANGE_EVENT));
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    const nextId = nextTabId(sectionIds, id, event.key);
    if (nextId === undefined) return;
    event.preventDefault();
    select(nextId);
    document.getElementById(tabDomId(nextId))?.focus();
  }

  return { selectedId, select, onKeyDown };
}
