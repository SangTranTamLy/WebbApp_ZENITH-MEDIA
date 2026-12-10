import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  CornerDownRight,
  Folder,
  Grid2X2,
  Layers,
  Package,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  localized,
  type CatalogCard,
  type Category,
} from "@zenith/shared/browser";
import { useShop } from "../lib/context";
import { api, errorMessage } from "../lib/api";
import { useResource } from "../lib/useResource";
import { ProductCard } from "../components/ProductCard";
import { OfferFilters } from "../components/OfferFilters";
import "./catalog.css";
import { Empty, ErrorState } from "../components/Primitives";

type Catalog = { products: CatalogCard[]; total: number };

function CategoryFilters({
  category,
  onChange,
}: {
  category: string;
  onChange: (id: string) => void;
}) {
  const { t, locale, categories, catalogError, reloadConfig } = useShop();
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const all = t("Tất cả tài nguyên", "All assets");
  const current = categories.find((c) => c.id === category);
  function option(c?: Category) {
    const id = c?.id ?? "";
    const Icon = !c
      ? Grid2X2
      : c.parentId
        ? CornerDownRight
        : id === "video"
          ? Clapperboard
          : id === "ae"
            ? Layers
            : id === "bundle"
              ? Package
              : Folder;
    return (
      <button
        type="button"
        key={id}
        className={c?.parentId ? "category-child" : ""}
        aria-pressed={category === id}
        onClick={() => {
          onChange(id);
          setExpanded(false);
          if (expanded) toggle.current?.focus();
        }}
      >
        <Icon size={17} aria-hidden="true" />
        <span>{c ? localized(c.name, locale) : all}</span>
        {category === id && (
          <Check className="category-check" size={15} aria-hidden="true" />
        )}
      </button>
    );
  }
  return (
    <nav
      className="catalog-categories"
      aria-label={t("Lọc theo danh mục", "Filter by category")}
    >
      <h2>
        <SlidersHorizontal size={17} />
        {t("Danh mục", "Categories")}
      </h2>
      <button
        ref={toggle}
        className="category-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls="catalog-category-list"
        onClick={() => setExpanded(!expanded)}
      >
        <SlidersHorizontal size={17} />
        {t("Danh mục", "Categories")}
        <span>{current ? localized(current.name, locale) : all}</span>
        <ChevronDown size={16} />
      </button>
      <div
        id="catalog-category-list"
        className="catalog-category-list"
        data-expanded={expanded}
      >
        {catalogError && (
          <ErrorState
            message={catalogError}
            retry={() => void reloadConfig()}
          />
        )}
        {option()}
        {categories
          .filter((c) => !c.parentId)
          .map((root) => (
            <div key={root.id} className="category-branch">
              {option(root)}
              {categories.filter((c) => c.parentId === root.id).map(option)}
            </div>
          ))}
      </div>
    </nav>
  );
}

function CatalogResults({
  query,
  data,
  loading,
  error,
  reload,
  setData,
}: {
  query: string;
  data: Catalog | null;
  loading: boolean;
  error: string;
  reload: () => void;
  setData: (data: Catalog) => void;
}) {
  const { locale, t } = useShop();
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreError, setMoreError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const shown = data?.products ?? [];
  const offset = nextOffset ?? shown.length;

  async function more() {
    if (request.current || !data) return;
    const controller = new AbortController();
    request.current = controller;
    setMoreBusy(true);
    setMoreError("");
    try {
      const next = await api<Catalog>(`/catalog?${query}&offset=${offset}`, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const byId = new Map(
        [...data.products, ...next.products].map((p) => [p.id, p]),
      );
      setData({ products: [...byId.values()], total: next.total });
      setNextOffset(
        next.products.length ? offset + next.products.length : next.total,
      );
    } catch (e) {
      if (!controller.signal.aborted) setMoreError(errorMessage(e, locale));
    } finally {
      if (!controller.signal.aborted) setMoreBusy(false);
      request.current = null;
    }
  }
  return (
    <>
      {error ? (
        <ErrorState message={error} retry={reload} />
      ) : loading && !data ? (
        <div className="product-grid catalog-skeleton" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <div key={i} />
          ))}
        </div>
      ) : shown.length ? (
        <>
          <div className="product-grid">
            {shown.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {moreError && <ErrorState message={moreError} />}
          {data && offset < data.total && (
            <button
              className="button secondary load-more"
              type="button"
              disabled={moreBusy}
              onClick={() => void more()}
            >
              {moreBusy
                ? t("Đang tải…", "Loading…")
                : t("Xem thêm sản phẩm", "Load more assets")}
              <ChevronDown size={16} />
            </button>
          )}
        </>
      ) : (
        <Empty
          title={t("Chưa tìm thấy sản phẩm", "No assets found")}
          body={t(
            "Thử từ khóa hoặc danh mục khác.",
            "Try another search or category.",
          )}
        />
      )}
    </>
  );
}

export function Shop() {
  const { t, locale, categories } = useShop();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const sort = params.get("sort") || "featured";
  const current = categories.find((c) => c.id === category);
  const query = new URLSearchParams({
    view: "cards",
    q,
    category,
    sort,
    limit: "12",
    ...Object.fromEntries(
      ["quality", "min", "max", "ae"].flatMap((key) =>
        params.get(key) ? [[key, params.get(key)!]] : [],
      ),
    ),
  }).toString();
  const { data, loading, error, reload, setData } = useResource<Catalog>(
    `/catalog?${query}`,
  );
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searchInput.current) searchInput.current.value = q;
  }, [q]);
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  function clear() {
    const next = new URLSearchParams(params);
    next.delete("q");
    next.delete("category");
    for (const key of ["quality", "min", "max", "ae"]) next.delete(key);
    setParams(next);
    searchInput.current?.focus({ preventScroll: true });
  }
  return (
    <div className="container shop-page">
      <nav className="catalog-crumbs" aria-label={t("Đường dẫn", "Breadcrumb")}>
        <Link to="/">{t("Trang chủ", "Home")}</Link>
        <ChevronRight size={13} />
        <span>{t("Khám phá", "Explore")}</span>
      </nav>
      <div className="catalog-masthead">
        <div>
          <h1>
            {current
              ? localized(current.name, locale)
              : t("Tài nguyên cho mọi ý tưởng", "Assets for every idea")}
          </h1>
          <p>
            {t(
              "Khám phá video, overlay và bộ công cụ After Effects cho dự án của bạn.",
              "Browse videos, overlays and After Effects assets for your next project.",
            )}
          </p>
        </div>
        <form
          className="search-field catalog-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            change(
              "q",
              String(new FormData(e.currentTarget).get("q") ?? "").trim(),
            );
          }}
        >
          <Search size={19} aria-hidden="true" />
          <input
            ref={searchInput}
            type="search"
            name="q"
            defaultValue={q}
            aria-label={t("Tìm sản phẩm", "Search assets")}
            placeholder={t(
              "Tìm video, overlay, preset…",
              "Search videos, overlays, presets…",
            )}
          />
          <button type="submit">{t("Tìm", "Search")}</button>
        </form>
      </div>
      <div className="catalog-layout">
        <aside className="catalog-filter-column">
          <CategoryFilters
            category={category}
            onChange={(id) => change("category", id)}
          />
          <OfferFilters params={params} apply={setParams} />
        </aside>
        <div className="catalog-results">
          <div className="catalog-result-bar">
            <p role="status">
              {data ? (
                <>
                  <strong>{data.total}</strong>{" "}
                  {t("tài nguyên", data.total === 1 ? "asset" : "assets")}
                  {q && (
                    <>
                      {" "}
                      · <bdi>“{q}”</bdi>
                    </>
                  )}
                </>
              ) : loading ? (
                t("Đang tìm…", "Searching…")
              ) : null}
            </p>
            <label className="catalog-sort">
              <ArrowDownUp size={16} />
              <select
                aria-label={t("Sắp xếp sản phẩm", "Sort products")}
                value={sort}
                onChange={(e) => change("sort", e.target.value)}
              >
                <option value="featured">
                  {t("Đề xuất của Studio", "Studio picks")}
                </option>
                <option value="newest">{t("Mới nhất", "Newest")}</option>
                <option value="price-asc">
                  {t("Giá thấp đến cao", "Price: low to high")}
                </option>
                <option value="price-desc">
                  {t("Giá cao đến thấp", "Price: high to low")}
                </option>
              </select>
              <ChevronDown size={15} />
            </label>
          </div>
          {(q ||
            category ||
            ["quality", "min", "max", "ae"].some((k) => params.has(k))) && (
            <button className="clear-filters" type="button" onClick={clear}>
              <X size={14} />
              {t("Xóa bộ lọc", "Clear filters")}
            </button>
          )}
          <CatalogResults
            key={query}
            query={query}
            data={data}
            loading={loading}
            error={error}
            reload={reload}
            setData={setData}
          />
        </div>
      </div>
    </div>
  );
}
