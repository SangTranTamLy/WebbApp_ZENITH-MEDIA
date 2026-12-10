import { useEffect, useRef } from "react";

type DataPreference = EventTarget & { saveData?: boolean };

// Only start optional motion for visible elements. The unenhanced DOM is fully usable.
export function useHomeReveals() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = root.current;
    if (!host || !("IntersectionObserver" in window)) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (
      navigator as Navigator & { connection?: DataPreference }
    ).connection;
    const seen = new WeakSet<HTMLElement>();
    const inView = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const node = entry.target as HTMLElement;
          node.dataset.entered = "true";
          seen.add(node);
          inView.unobserve(node);
        }
      },
      { threshold: 0.12 },
    );
    const visit = (node: Element, observe: boolean) => {
      const apply = (item: HTMLElement) => {
        if (!observe) inView.unobserve(item);
        else if (!seen.has(item)) inView.observe(item);
      };
      if (node instanceof HTMLElement && node.hasAttribute("data-home-reveal"))
        apply(node);
      node.querySelectorAll<HTMLElement>("[data-home-reveal]").forEach(apply);
    };
    const changes = new MutationObserver((records) => {
      for (const record of records) {
        record.removedNodes.forEach((node) => {
          if (node instanceof Element) visit(node, false);
        });
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) visit(node, true);
        });
      }
    });
    const preferences = () => {
      const enabled = !reduce.matches && !connection?.saveData;
      host.dataset.motion = enabled ? "on" : "off";
      changes.disconnect();
      inView.disconnect();
      if (enabled) {
        visit(host, true);
        changes.observe(host, { childList: true, subtree: true });
      }
    };
    preferences();
    reduce.addEventListener("change", preferences);
    connection?.addEventListener("change", preferences);
    return () => {
      changes.disconnect();
      inView.disconnect();
      reduce.removeEventListener("change", preferences);
      connection?.removeEventListener("change", preferences);
      delete host.dataset.motion;
    };
  }, []);
  return root;
}
