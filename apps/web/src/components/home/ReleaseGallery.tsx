import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Image as ImageIcon } from "lucide-react";
import { localized, type CatalogCard } from "@zenith/shared/browser";
import { useShop } from "../../lib/context";
import { LazyImage } from "../Preview";
import { ErrorState, Loading } from "../Primitives";

interface Props {
  products: CatalogCard[];
  loading: boolean;
  error: string;
  retry: () => void;
}

export function ReleaseGallery({ products, loading, error, retry }: Props) {
  const { t, locale, money } = useShop();
  const [selectedId, select] = useState("");
  const active =
    products.find((product) => product.id === selectedId) ?? products[0];
  if (!active && !loading && !error) return null;
  return (
    <section
      className="latest-section container"
      aria-labelledby="latest-heading"
    >
      <div className="section-head" data-home-reveal>
        <h2 id="latest-heading">
          {t("Mới từ Studio", "Fresh from the studio")}
        </h2>
        <Link to="/shop?sort=newest">
          {t("Xem sản phẩm mới", "See new releases")}
          <ArrowRight size={17} />
        </Link>
      </div>
      {error ? (
        <ErrorState message={error} retry={retry} />
      ) : loading ? (
        <Loading />
      ) : (
        <div className="release-layout">
          <div className="release-monitor" data-home-reveal>
            <div className="release-window">
              {products.map((p) => (
                <div
                  className="release-layer"
                  data-current={p.id === active.id}
                  key={p.id}
                  aria-hidden={p.id !== active.id}
                >
                  {p.cover ? (
                    <LazyImage
                      src={p.cover}
                      art={p.coverArt}
                      sizes="(max-width: 760px) 0px, 48vw"
                      alt={localized(p.title, locale)}
                    />
                  ) : (
                    <ImageIcon size={32} aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
            <div className="release-caption">
              <span>{active.tags[0] ?? active.kind}</span>
              <Link to={`/products/${active.slug}`}>
                {localized(active.title, locale)}
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
          <div className="latest-list">
            {products.map((p, i) => (
              <Link
                key={p.id}
                to={`/products/${p.slug}`}
                className="latest-item"
                data-home-reveal
                data-selected={p.id === active.id}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "touch") select(p.id);
                }}
                onFocus={() => select(p.id)}
              >
                <span className="release-number" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="release-thumb" aria-hidden="true">
                  {p.cover && (
                    <LazyImage
                      src={p.cover}
                      art={p.coverArt}
                      sizes="78px"
                      alt=""
                    />
                  )}
                </div>
                <div className="release-info">
                  <span>{p.tags[0] ?? p.kind}</span>
                  <h3>{localized(p.title, locale)}</h3>
                </div>
                {p.offers.length > 0 && (
                  <strong>
                    {money(Math.min(...p.offers.map((o) => o.priceVnd)))}
                  </strong>
                )}
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
