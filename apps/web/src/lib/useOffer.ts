import { useEffect, useState } from "react";
import {
  ownershipKey,
  type PublicProduct,
  type Quote,
} from "@zenith/shared/browser";
import { useShop } from "./context";
import { useActivity, trackActivity } from "./activity";
import { post } from "./api";

export function useOffer(product: PublicProduct, initial?: string | null) {
  const { me } = useShop();
  useActivity("view", product.kind, product.id);
  const [id, setId] = useState(initial ?? product.offers[0]?.id);
  const offer = product.offers.find((o) => o.id === id) ?? product.offers[0];
  const owned =
    !!offer &&
    !!me?.entitlements.some((e) => e.line.rights.includes(ownershipKey(offer)));
  const actor = me?.actor.id;
  const key = JSON.stringify([actor, offer?.id, owned]);
  const [result, setResult] = useState<{ key: string; quote: Quote } | null>(
    null,
  );
  useEffect(() => {
    if (!actor || !offer || owned) return;
    let live = true;
    void post<Quote>("/quote", { offerIds: [offer.id], coupon: "" })
      .then((quote) => {
        if (live) setResult({ key, quote });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [actor, offer, owned, key]);
  const quote = result?.key === key ? result.quote : null;
  const select = (next: string) => {
    if (next !== offer?.id) {
      setId(next);
      trackActivity("option", product.kind);
    }
  };
  return {
    offer,
    select,
    owned,
    quote,
    price: quote?.totalVnd ?? offer?.priceVnd ?? 0,
  };
}
