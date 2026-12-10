import { useLayoutEffect, useRef } from "react";
import { localized, type Category } from "@zenith/shared/browser";
import { useShop } from "../../lib/context";

export function FeaturedFilters({
  categories,
  active,
  onSelect,
}: {
  categories: Category[];
  active: string;
  onSelect: (category: string) => void;
}) {
  const { t, locale } = useShop();
  const group = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = group.current;
    const current = host?.querySelector<HTMLElement>(
      'button[aria-pressed="true"]',
    );
    if (!host || !current) return;
    const measure = () => {
      host.style.setProperty("--pill-x", `${current.offsetLeft}px`);
      host.style.setProperty("--pill-y", `${current.offsetTop}px`);
      host.style.setProperty("--pill-w", `${current.offsetWidth}px`);
      host.style.setProperty("--pill-h", `${current.offsetHeight}px`);
      host.dataset.measured = "true";
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    host
      .querySelectorAll("button")
      .forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [active, categories, locale]);
  return (
    <div
      ref={group}
      className="category-pills featured-filters"
      role="group"
      aria-label={t("Lọc tài nguyên nổi bật", "Filter featured assets")}
    >
      <span className="filter-indicator" aria-hidden="true" />
      <button
        type="button"
        aria-pressed={!active}
        className={!active ? "active" : ""}
        onClick={() => onSelect("")}
      >
        {t("Tất cả tài nguyên", "All assets")}
      </button>
      {categories
        .filter((c) => c.parentId || c.id !== "video")
        .map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={active === c.id}
            className={active === c.id ? "active" : ""}
            onClick={() => onSelect(c.id)}
          >
            {localized(c.name, locale)}
          </button>
        ))}
    </div>
  );
}
