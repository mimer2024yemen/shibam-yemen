export interface PersistedEntry<T> {
  value: T;
  updatedAt: number;
}

export function readPersistedEntry<T>(key: string): PersistedEntry<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedEntry<T>;
    if (!parsed || typeof parsed !== 'object' || !('value' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readPersistedValue<T>(key: string): T | undefined {
  return readPersistedEntry<T>(key)?.value;
}

export function readPersistedUpdatedAt(key: string): number {
  const updatedAt = readPersistedEntry<unknown>(key)?.updatedAt;
  return typeof updatedAt === 'number' ? updatedAt : 0;
}

export function writePersistedValue<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify({ value, updatedAt: Date.now() } satisfies PersistedEntry<T>));
  } catch {
    // ignore storage errors
  }
}
