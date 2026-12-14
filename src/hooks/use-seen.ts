"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface SeenItem {
  id: number;
  title: string;
  posterPath: string | null;
  year: string;
  addedAt: number;
}

const STORAGE_KEY = "filmchin-seen";

function readStorage(): SeenItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeStorage(items: SeenItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function useSeen() {
  const [items, setItems] = useState<SeenItem[]>(() => readStorage());
  // True once we know the visitor is logged in; guests stay local-only.
  const syncedRef = useRef(false);

  // On load, if logged in, merge guest films into the account and adopt
  // the account list (so phone and computer show the same seen films).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const local = readStorage();
        const res = await fetch("/api/seen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: local }),
        });
        if (!res.ok) return; // guest: keep the local list as-is
        const data = await res.json();
        if (cancelled || !Array.isArray(data.items)) return;
        syncedRef.current = true;
        writeStorage(data.items);
        setItems(data.items);
      } catch {
        // Offline or accounts not configured: local list still works.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const pushToAccount = useCallback((newItems: SeenItem[]) => {
    if (!syncedRef.current || newItems.length === 0) return;
    fetch("/api/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: newItems }),
    }).catch(() => {});
  }, []);

  const add = useCallback(
    (item: Omit<SeenItem, "addedAt">) => {
      const withDate = { ...item, addedAt: Date.now() };
      const updated = [...items.filter((i) => i.id !== item.id), withDate];
      writeStorage(updated);
      setItems(updated);
      pushToAccount([withDate]);
    },
    [items, pushToAccount],
  );

  const addMany = useCallback(
    (newItems: Omit<SeenItem, "addedAt">[]) => {
      const known = new Set(items.map((i) => i.id));
      const fresh = newItems
        .filter((item) => !known.has(item.id))
        .map((item) => ({ ...item, addedAt: Date.now() }));
      const updated = [...items, ...fresh];
      writeStorage(updated);
      setItems(updated);
      pushToAccount(fresh);
      return fresh.length;
    },
    [items, pushToAccount],
  );

  const remove = useCallback(
    (id: number) => {
      const updated = items.filter((i) => i.id !== id);
      writeStorage(updated);
      setItems(updated);
      if (syncedRef.current) {
        fetch(`/api/seen?id=${id}`, { method: "DELETE" }).catch(() => {});
      }
    },
    [items],
  );

  const has = useCallback(
    (id: number) => items.some((i) => i.id === id),
    [items],
  );

  return { items, add, addMany, remove, has };
}
