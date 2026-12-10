import { lazy, Suspense, useState } from "react";
import { Loading, Modal } from "./Primitives";
import { Clapperboard, Heart, Layers, Package, ScanEye } from "lucide-react";
import { Link } from "react-router-dom";
import {
  localized,
  ownershipKey,
  type CatalogCard,
} from "@zenith/shared/browser";
import { useShop } from "../lib/context";
import { Preview } from "./Preview";
import { errorMessage } from "../lib/api";
import "./ProductCard.css";

const QuickView = lazy(() => import("./QuickView"));

export function ProductCard({
  product,
  reveal,
}: {
  product: CatalogCard;
  reveal?: boolean;
}) {
  const { locale, t, money, me, toggleWishlist, toast } = useShop();
  const [quick, setQuick] = useState(false);
  const href = `/products/${product.slug}${product.matchedOfferId ? `?option=${encodeURIComponent(product.matchedOfferId)}` : ""}`;
  const rights = new Set(me?.entitlements.flatMap((e) => e.line.rights) ?? []);
  const remaining = product.offers.filter((o) => !rights.has(ownershipKey(o)));
  const owned = remaining.length === 0 && product.offers.length > 0;
  const partial = !owned && remaining.length < product.offers.length;
  const saved = me?.wishlist.includes(product.id);
  const Kind =
    product.kind === "bundle"
      ? Package
      : product.kind === "ae"
        ? Layers
        : Clapperboard;
  const formats = [
    ...new Set(
      product.offers.map((o) => o.quality || o.release).filter(Boolean),
    ),
  ].join(" / ");
  const title = localized(product.title, locale);
  return (
    <article
      className="product-card"
      data-home-reveal={reveal ? "" : undefined}
    >
      <Link to={href} className="product-image" aria-label={title}>
        <Preview
          url={product.media.find((m) => m.type === "video")?.url}
          art={product.coverArt}
          poster={product.cover}
          auto
          label={title}
          sizes="(max-width: 767px) 48vw, (max-width: 1100px) 44vw, (max-width: 1440px) 31vw, 430px"
        />
      </Link>
      <button
        className="quick-trigger"
        type="button"
        aria-label={`${t("Xem nhanh", "Quick view")} · ${title}`}
        onClick={() => setQuick(true)}
      >
        <ScanEye size={16} />
        <span>{t("Xem nhanh", "Quick view")}</span>
      </button>
      <div className="card-info">
        <div className="card-heading">
          <div className="card-category">
            <Kind size={14} aria-hidden="true" />
            {product.kind === "bundle"
              ? "Bundle"
              : product.kind === "ae"
                ? "After Effects"
                : (product.tags[0] ?? "Video")}
          </div>
          <button
            className={`icon-button favorite ${saved ? "selected" : ""}`}
            aria-label={`${
              saved
                ? t("Bỏ yêu thích", "Remove from wishlist")
                : t("Yêu thích", "Add to wishlist")
            } · ${title}`}
            aria-pressed={!!saved}
            onClick={() => {
              void toggleWishlist(product.id).catch((e) =>
                toast(errorMessage(e, locale)),
              );
            }}
          >
            <Heart size={18} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>
        <h3>
          <Link className="product-title" to={href}>
            {title}
          </Link>
        </h3>
        <div className="card-purchase">
          {owned ? (
            <Link
              to={`/library?offer=${encodeURIComponent(product.matchedOfferId ?? product.offers[0].id)}`}
            >
              {t("Mở Thư viện", "Open library")}
            </Link>
          ) : (
            remaining.length > 0 && (
              <strong>
                {remaining.length > 1 && <small>{t("Từ", "From")} </small>}
                {money(Math.min(...remaining.map((o) => o.priceVnd)))}
              </strong>
            )
          )}
          <span>
            {partial
              ? t("Đã sở hữu một phần", "Partly owned")
              : owned
                ? t("Đã sở hữu", "In your library")
                : formats}
          </span>
        </div>
      </div>
      {quick && (
        <Modal open onClose={() => setQuick(false)} title={title}>
          <Suspense fallback={<Loading />}>
            <QuickView
              slug={product.slug}
              option={product.matchedOfferId}
              close={() => setQuick(false)}
            />
          </Suspense>
        </Modal>
      )}
    </article>
  );
}
