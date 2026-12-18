export const tabDomId = (id: string) => `settings-tab-${id}`;

export const panelDomId = (id: string) => `settings-panel-${id}`;

export function hashTabId(sectionIds: string[], hash: string): string | undefined {
  const id = hash.replace(/^#/, "");
  return sectionIds.includes(id) ? id : undefined;
}

export function nextTabId(sectionIds: string[], currentId: string, key: string): string | undefined {
  const last = sectionIds.length - 1;
  const index = sectionIds.indexOf(currentId);
  switch (key) {
    case "ArrowRight":
      return sectionIds[index >= last ? 0 : index + 1];
    case "ArrowLeft":
      return sectionIds[index <= 0 ? last : index - 1];
    case "Home":
      return sectionIds[0];
    case "End":
      return sectionIds[last];
    default:
      return undefined;
  }
}
