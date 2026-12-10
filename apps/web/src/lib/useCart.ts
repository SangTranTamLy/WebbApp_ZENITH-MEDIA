import { useCallback, useEffect, useRef, useState } from "react";
import type { Cart, PublicOffer, PublicProduct } from "@zenith/shared/browser";
import { api, patch } from "./api";
import type { CartItem } from "./context";

const guestKey = "zenith-cart";
const pendingKey = (id: string) => "zenith-pending-cart:" + id;
const persist = (id: string, edits: Delta[]) =>
  sessionStorage.setItem(pendingKey(id), JSON.stringify(edits));
type Delta = { add: string[]; remove: string[] };
function read<T>(storage: Storage, key: string, fallback: T): T {
  try {
    return JSON.parse(storage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function cartItem(p: PublicProduct, o: PublicOffer): CartItem {
  return {
    kind: p.kind,
    offerId: o.id,
    productId: p.id,
    slug: p.slug,
    title: p.title,
    label: o.label,
    priceVnd: o.priceVnd,
    cover: p.cover,
    rights: o.grantedRights,
  };
}
export async function loadItems(ids: string[]): Promise<CartItem[]> {
  if (!ids.length) return [];
  const { products } = await api<{ products: PublicProduct[] }>(
    `/cart/details?offers=${encodeURIComponent(ids.join(","))}`,
  );
  const items = new Map(
    products.flatMap((p) =>
      p.offers.map((o) => [o.id, cartItem(p, o)] as const),
    ),
  );
  return ids.flatMap((id) => items.get(id) ?? []);
}
export function useCart() {
  const [cart, setCart] = useState<CartItem[]>(() =>
    read(localStorage, guestKey, []),
  );
  const [syncError, setSyncError] = useState(false);
  const owner = useRef<string | null>(null);
  const rows = useRef(cart);
  const sequence = useRef(0);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef<Delta[]>([]);
  const apply = useCallback((items: CartItem[]) => {
    rows.current = items;
    setCart(items);
  }, []);
  const importing = useRef(false);
  const drain = useCallback(async () => {
    const id = owner.current;
    if (!id) return;
    const queue = pending.current;
    const task = writes.current
      .catch(() => {})
      .then(async () => {
        while (
          owner.current === id &&
          pending.current === queue &&
          queue.length
        ) {
          const edit = pending.current[0];
          await patch<Cart>("/cart", edit);
          if (owner.current !== id || queue !== pending.current) return;
          queue.shift();
          persist(id, queue);
          localStorage.setItem("zenith-cart-signal:" + id, crypto.randomUUID());
        }
        if (owner.current === id) setSyncError(false);
      });
    writes.current = task;
    try {
      await task;
    } catch (e) {
      if (owner.current === id) setSyncError(true);
      throw e;
    }
  }, []);
  const refresh = useCallback(
    async (initial?: string[]) => {
      const id = owner.current,
        token = ++sequence.current;
      if (!id) {
        apply(read(localStorage, guestKey, []));
        return;
      }
      try {
        const hasEdits = pending.current.length > 0;
        await drain();
        if (owner.current !== id || sequence.current !== token) return;
        const serverIds =
          initial && !hasEdits ? initial : (await api<Cart>("/cart")).offerIds;
        const guest = importing.current
          ? read<CartItem[]>(localStorage, guestKey, [])
          : [];
        const ids = [
          ...new Set([...serverIds, ...guest.map((i) => i.offerId)]),
        ].slice(0, 30);
        const items = await loadItems(ids);
        if (owner.current !== id || sequence.current !== token) return;
        const available = new Set(items.map((i) => i.offerId));
        const add = guest
          .map((i) => i.offerId)
          .filter((k) => available.has(k) && !serverIds.includes(k));
        const remove = serverIds.filter((k) => !available.has(k));
        if (add.length || remove.length) {
          pending.current.push({ add, remove });
          persist(id, pending.current);
          await drain();
          if (owner.current !== id || sequence.current !== token) return;
        }
        if (importing.current) {
          const remaining = read<CartItem[]>(localStorage, guestKey, []).filter(
            (i) => !ids.includes(i.offerId),
          );
          if (remaining.length)
            localStorage.setItem(guestKey, JSON.stringify(remaining));
          else localStorage.removeItem(guestKey);
          importing.current = false;
        }
        apply(items);
      } catch (e) {
        if (owner.current === id) setSyncError(true);
        throw e;
      }
    },
    [apply, drain],
  );
  const connect = useCallback(
    async (id: string | null, serverIds: string[] = []) => {
      if (id && owner.current === id && !importing.current) return;
      if (owner.current !== id) {
        owner.current = id;
        pending.current = id ? read(sessionStorage, pendingKey(id), []) : [];
        importing.current = !!id;
        setSyncError(false);
        apply(id ? [] : read(localStorage, guestKey, []));
      }
      await refresh(serverIds).catch(() => {});
    },
    [apply, refresh],
  );
  const mutate = (items: CartItem[], delta: Delta) => {
    sequence.current++;
    apply(items);
    if (!owner.current) {
      localStorage.setItem(guestKey, JSON.stringify(items));
      return;
    }
    pending.current.push(delta);
    persist(owner.current, pending.current);
    void drain().catch(() => {});
  };
  useEffect(() => {
    const update = () => {
      void refresh().catch(() => setSyncError(true));
    };
    const signal = (e: StorageEvent) => {
      if (
        e.key ===
        (owner.current ? "zenith-cart-signal:" + owner.current : guestKey)
      )
        update();
    };
    window.addEventListener("storage", signal);
    window.addEventListener("online", update);
    return () => {
      window.removeEventListener("storage", signal);
      window.removeEventListener("online", update);
    };
  }, [refresh]);
  return {
    cart,
    connect,
    syncError,
    refresh,
    flush: drain,
    add: (item: CartItem) => {
      if (!rows.current.some((i) => i.offerId === item.offerId))
        mutate([...rows.current, item], { add: [item.offerId], remove: [] });
    },
    remove: (id: string) =>
      mutate(
        rows.current.filter((i) => i.offerId !== id),
        { add: [], remove: [id] },
      ),
    consumed: (ids: string[]) => {
      sequence.current++;
      apply(rows.current.filter((i) => !ids.includes(i.offerId)));
      if (owner.current)
        localStorage.setItem(
          "zenith-cart-signal:" + owner.current,
          crypto.randomUUID(),
        );
    },
  };
}
