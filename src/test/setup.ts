import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Node 25 exposes its own experimental Web Storage global (backed by an invalid
// --localstorage-file flag in some test runners) that shadows jsdom's Storage
// implementation, so localStorage.clear() is missing. Install a complete
// in-memory Storage implementation for every jsdom test.
function createMemoryStorage(): Storage {
  let store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store = new Map();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
  return storage;
}

if (typeof window !== 'undefined') {
  const local = createMemoryStorage();
  const session = createMemoryStorage();
  for (const target of [globalThis, window]) {
    Object.defineProperty(target, 'localStorage', { value: local, configurable: true });
    Object.defineProperty(target, 'sessionStorage', { value: session, configurable: true });
  }
}

afterEach(() => {
  cleanup();
});
