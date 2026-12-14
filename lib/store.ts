"use client";

import { useCallback, useEffect, useState } from "react";
import { loadImage } from "./files";

export function usePersistentState<T extends object>(key: string, initial: T) {
  const [state, setState] = useState(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      if (saved) setState({ ...initial, ...JSON.parse(saved) });
    } catch {}
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (loaded) localStorage.setItem(key, JSON.stringify(state));
  }, [key, state, loaded]);

  const update = useCallback((patch: Partial<T>) => setState((s) => ({ ...s, ...patch })), []);
  return [state, update, loaded] as const;
}

type Entry = { id: string; blob: Blob; created: number };

function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("waku", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("backgrounds", { keyPath: "id" });
      request.result.createObjectStore("frames", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const request = fn(db.transaction(store, mode).objectStore(store));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export type StoredImage = { id: string; url: string; image: HTMLImageElement };

export function useImageLibrary(store: "backgrounds" | "frames") {
  const [items, setItems] = useState<StoredImage[]>([]);

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    run<Entry[]>(store, "readonly", (s) => s.getAll())
      .then((entries) =>
        Promise.all(
          entries
            .sort((a, b) => a.created - b.created)
            .map(async (entry) => {
              const url = URL.createObjectURL(entry.blob);
              urls.push(url);
              return { id: entry.id, url, image: await loadImage(url) };
            }),
        ),
      )
      .then((loaded) => !cancelled && setItems(loaded))
      .catch(() => {});
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [store]);

  const add = useCallback(
    async (blob: Blob) => {
      const id = crypto.randomUUID();
      const url = URL.createObjectURL(blob);
      const image = await loadImage(url);
      await run(store, "readwrite", (s) => s.put({ id, blob, created: Date.now() } satisfies Entry));
      setItems((list) => [...list, { id, url, image }]);
      return id;
    },
    [store],
  );

  const remove = useCallback(
    async (id: string) => {
      await run(store, "readwrite", (s) => s.delete(id));
      setItems((list) => list.filter((item) => item.id !== id));
    },
    [store],
  );

  return { items, add, remove };
}
