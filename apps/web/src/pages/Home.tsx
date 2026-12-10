import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Film,
  Layers,
  Package,
  Plus,
} from "lucide-react";
import { localized, type CatalogCard } from "@zenith/shared/browser";
import { useShop } from "../lib/context";
import { useResource } from "../lib/useResource";
import { ProductCard } from "../components/ProductCard";
import { Empty, ErrorState } from "../components/Primitives";
import { BundleScreening } from "../components/home/BundleScreening";
import { ReleaseGallery } from "../components/home/ReleaseGallery";
import { FeaturedFilters } from "../components/home/FeaturedFilters";
import { useHomeReveals } from "../components/home/useHomeReveals";
import "../components/home/home-sections.css";
import { StudioShowcase } from "../components/StudioShowcase";

type Collection = { products: CatalogCard[]; total: number };
interface HomeData {
  products: CatalogCard[];
  heroMediaId: string | null;
  featuredIds: string[];
  latestIds: string[];
  heroProductId: string | null;
  bundleId: string | null;
}

export function Home() {
  const { t, locale, settings, categories, catalogError, reloadConfig } =
    useShop();
  const lowerSections = useHomeReveals();
  const [category, setCategory] = useState("");
  const home = useResource<HomeData>("/storefront?view=cards");
  const filtered = useResource<Collection>(
    category
      ? `/catalog?view=cards&limit=6&category=${encodeURIComponent(category)}`
      : null,
  );
  const byId = new Map(home.data?.products.map((p) => [p.id, p]));
  const resolve = (ids?: string[]) =>
    (ids ?? []).flatMap((id) => byId.get(id) ?? []);
  const picks = resolve(home.data?.featuredIds);
  const featured = category ? filtered : { ...home, data: { products: picks } };
  const newest = resolve(home.data?.latestIds);
  const hero = byId.get(home.data?.heroProductId ?? "");
  const frames = (
    hero
      ? [hero, ...picks.filter((p) => p.id !== hero.id && p.cover)]
      : picks.filter((p) => p.cover)
  ).slice(0, 3);
  const bundle = byId.get(home.data?.bundleId ?? "");
  const roots = categories.filter((c) => !c.parentId);
  const loadingCategories = !settings && !catalogError;

  return (
    <div className="storefront">
      <StudioShowcase
        frames={frames}
        heroMediaId={home.data?.heroMediaId ?? settings?.heroMediaId}
        loading={home.loading}
        error={home.error}
        retry={home.reload}
      />

      <div ref={lowerSections} className="home-sections" id="studio-sections">
        <nav
          className="asset-categories container"
          aria-label={t("Nhóm sản phẩm", "Asset categories")}
          aria-busy={loadingCategories}
        >
          {loadingCategories &&
            [0, 1, 2].map((i) => (
              <span
                key={i}
                aria-hidden="true"
                className="category-placeholder"
              />
            ))}
          {roots.map((c) => {
            const Icon =
              c.id === "ae" ? Layers : c.id === "bundle" ? Package : Film;
            return (
              <Link to={`/shop?category=${c.id}`} key={c.id} data-home-reveal>
                <span className="category-symbol">
                  <Icon size={23} strokeWidth={1.6} />
                </span>
                <div>
                  <strong>{localized(c.name, locale)}</strong>
                  <span>
                    {categories
                      .filter((child) => child.parentId === c.id)
                      .map((child) => localized(child.name, locale))
                      .join(" · ") ||
                      (c.id === "ae"
                        ? "Presets / Templates"
                        : c.id === "bundle"
                          ? t("Bộ tài nguyên trọn gói", "Creative collections")
                          : t("Xem tài nguyên", "Browse assets"))}
                  </span>
                </div>
                <ArrowUpRight size={18} />
              </Link>
            );
          })}
        </nav>
        {catalogError && (
          <div className="container">
            <ErrorState
              message={catalogError}
              retry={() => void reloadConfig()}
            />
          </div>
        )}

        <section
          className="collection-section container"
          aria-labelledby="featured-heading"
        >
          <div className="section-head featured-tools" data-home-reveal>
            <h2 id="featured-heading">
              {t("Tuyển chọn của Studio", "Studio selections")}
            </h2>
            <FeaturedFilters
              categories={categories}
              active={category}
              onSelect={setCategory}
            />
            <Link to="/shop">
              {t("Xem tất cả", "View all")}
              <ArrowRight size={17} />
            </Link>
          </div>
          {featured.loading ? (
            <div
              className="product-skeletons"
              aria-label={t("Đang tải sản phẩm", "Loading assets")}
              role="status"
            >
              {[0, 1, 2].map((n) => (
                <div key={n} />
              ))}
            </div>
          ) : featured.error ? (
            <ErrorState message={featured.error} retry={featured.reload} />
          ) : featured.data?.products.length ? (
            <div className="product-grid">
              {featured.data.products.map((p) => (
                <ProductCard key={p.id} product={p} reveal />
              ))}
            </div>
          ) : (
            <Empty
              title={t(
                "Bộ sưu tập đang được chuẩn bị",
                "This collection is taking shape",
              )}
              body={t(
                "Hãy thử một danh mục khác.",
                "Explore another category in the meantime.",
              )}
            />
          )}
        </section>

        {bundle && <BundleScreening key={bundle.id} bundle={bundle} />}
        <ReleaseGallery
          products={newest}
          loading={home.loading}
          error={home.error}
          retry={home.reload}
        />

        {!!settings?.faq.length && (
          <section className="store-faq container">
            <h2 data-home-reveal>
              {t("Trước khi bạn bắt đầu", "Before you get started")}
            </h2>
            <div>
              {settings.faq.slice(0, 3).map((f, i) => (
                <details key={i} data-home-reveal>
                  <summary>
                    {localized(f.question, locale)}
                    <Plus size={18} />
                  </summary>
                  <p>{localized(f.answer, locale)}</p>
                </details>
              ))}
              <Link className="text-link" to="/faq">
                {t("Xem tất cả câu hỏi", "All frequently asked questions")}
                <ArrowRight size={16} />
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
