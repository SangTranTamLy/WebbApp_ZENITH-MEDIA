import { useEffect, useRef } from "react";
import type { PublicProduct } from "@zenith/shared/browser";
type Kind = PublicProduct["kind"] | "mixed";
export function trackActivity(
  event: "view" | "option" | "checkout",
  kind: Kind,
) {
  const ref = document.referrer;
  const source = !ref
    ? "direct"
    : new URL(ref).origin === location.origin
      ? "internal"
      : "external";
  const body = JSON.stringify({
    event,
    kind,
    source,
    device: matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
  });
  void fetch((import.meta.env.VITE_SHOP_API_URL ?? "") + "/api/activity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  }).catch(() => {});
}
export function useActivity(
  event: "view" | "checkout",
  kind: Kind,
  key: string | null,
) {
  const previous = useRef("");
  useEffect(() => {
    if (key && key !== previous.current) {
      previous.current = key;
      trackActivity(event, kind);
    }
  }, [event, kind, key]);
}
