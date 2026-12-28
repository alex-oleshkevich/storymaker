export function store(id: string) {
  const memory = new Map<string, string>(), name = (key: string): string => `sm.${id}.${key}`;
  return {
    get<T>(key: string, fallback: T): T {
      try { const v = localStorage.getItem(name(key)) ?? memory.get(key); return v == null ? fallback : JSON.parse(v) as T } catch { const v = memory.get(key); return v == null ? fallback : JSON.parse(v) as T }
    },
    set(key: string, value: unknown): void {
      const v = JSON.stringify(value);
      memory.set(key, v);
      try { localStorage.setItem(name(key), v) } catch { return }
    },
    drop(key: string): void { memory.delete(key); try { localStorage.removeItem(name(key)) } catch { return } },
  };
}
export type Store = ReturnType<typeof store>;
