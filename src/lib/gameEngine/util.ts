export function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const normalize = (s: unknown) =>
  String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Snapshot helpers — Maps/Sets aren't JSON-serializable directly, so game
// classes convert them to arrays before persisting to Supabase and back on resume.
export const mapToArray = <K, V>(map: Map<K, V>): [K, V][] => [...map];
export const arrayToMap = <K, V>(arr: [K, V][] | undefined | null): Map<K, V> => new Map(arr ?? []);
export const setToArray = <T>(set: Set<T>): T[] => [...set];
export const arrayToSet = <T>(arr: T[] | undefined | null): Set<T> => new Set(arr ?? []);
