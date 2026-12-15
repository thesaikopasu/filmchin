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

async function requestBotChallengeIfNeeded(response: Response): Promise<boolean> {
  if (response.status !== 428) return false;
  const data = await response.clone().json().catch(() => ({}));
  if (!data.botChallenge) return false;
  window.dispatchEvent(
    new CustomEvent("filmchin:bot-challenge", {
      detail: { action: "seen_write", mode: data.botChallenge.mode },
    }),
  );
  return true;
}

export function useSeen() {
  const [items, setItems] = useState<SeenItem[]>(() => readStorage());
  // True once we know the visitor is logged in; guests stay local-only.
  const syncedRef = useRef(false);

  const syncWithAccount = useCallback(async () => {
    try {
      const local = readStorage();
      const res = await fetch("/api/seen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: local }),
      });
      if (await requestBotChallengeIfNeeded(res)) return;
      if (!res.ok) return; // guest: keep the local list as-is
      const data = await res.json();
      if (!Array.isArray(data.items)) return;
      syncedRef.current = true;
      writeStorage(data.items);
      setItems(data.items);
    } catch {
      // Offline or accounts not configured: local list still works.
    }
  }, []);

  // On load, if logged in, merge guest films into the account and adopt
  // the account list (so phone and computer show the same seen films).
  useEffect(() => {
    void (async () => {
      await syncWithAccount();
    })();
    const onBotSolved = (event: Event) => {
      const detail = (event as CustomEvent).detail as { action?: string };
      if (detail?.action === "seen_write") void syncWithAccount();
    };
    window.addEventListener("filmchin:bot-solved", onBotSolved);
    return () => window.removeEventListener("filmchin:bot-solved", onBotSolved);
  }, [syncWithAccount]);

  const pushToAccount = useCallback((newItems: SeenItem[]) => {
    if (!syncedRef.current || newItems.length === 0) return;
    fetch("/api/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: newItems }),
    })
      .then(requestBotChallengeIfNeeded)
      .catch(() => {});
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
        fetch(`/api/seen?id=${id}`, { method: "DELETE" })
          .then(requestBotChallengeIfNeeded)
          .catch(() => {});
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
