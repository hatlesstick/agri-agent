export type NamedRecord = { name: string };

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const substitution = previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      current.push(Math.min(previous[j] + 1, current[j - 1] + 1, substitution));
    }
    previous = current;
  }
  return previous[b.length];
}

export function allowedTypos(name: string): number {
  return Math.max(1, Math.floor(normalizeName(name).length / 5));
}

export function matchFieldName<T extends NamedRecord>(fields: T[], query: string): T | null {
  const wanted = normalizeName(query);
  const exact = fields.filter((field) => normalizeName(field.name) === wanted);
  if (exact.length === 1) return exact[0];
  const limit = allowedTypos(wanted);
  const close = fields
    .map((field) => ({ field, distance: editDistance(normalizeName(field.name), wanted) }))
    .filter((candidate) => candidate.distance <= limit)
    .sort((left, right) => left.distance - right.distance);
  if (close.length === 0) return null;
  if (close.length > 1 && close[0].distance === close[1].distance) return null;
  return close[0].field;
}
