import { Link } from "react-router-dom";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { localized, type PublicProduct } from "@zenith/shared/browser";
import { useShop } from "../lib/context";
import { useOffer } from "../lib/useOffer";
import { useResource } from "../lib/useResource";
import { ErrorState, Loading } from "./Primitives";
import { Preview } from "./Preview";
import { CompareFrame } from "./CompareFrame";
export default function QuickView({
  slug,
  option,
  close,
}: {
  slug: string;
  option?: string;
  close: () => void;
}) {
  const resource = useResource<{ product: PublicProduct }>(
    `/products/${slug}?related=none`,
  );
  if (resource.error)
    return <ErrorState message={resource.error} retry={resource.reload} />;
  return resource.data ? (
    <QuickProduct
      product={resource.data.product}
      option={option}
      close={close}
    />
  ) : (
    <Loading />
  );
}
function QuickProduct({
  product: p,
  option,
  close,
}: {
  product: PublicProduct;
  option?: string;
  close: () => void;
}) {
  const { locale, t, money, addCart } = useShop();
  const { offer, select, owned, price } = useOffer(p, option);
  const media = p.media[0],
    title = localized(p.title, locale);
  return (
    <div className="quick-body">
      <div className="quick-media">
        <Preview
          url={media?.type === "video" ? media.url : undefined}
          poster={
            media?.type === "image" ? media.url : media?.poster || p.cover
          }
          label={title}
        />
      </div>
      <div className="quick-meta">
        <span>{p.tags.join(" / ")}</span>
        <strong key={offer?.id}>{money(price)}</strong>
      </div>
      {offer && (
        <div
          className="offer-options"
          role="group"
          aria-label={t("Chọn phiên bản", "Choose an option")}
        >
          {p.offers.map((o) => (
            <button
              key={o.id}
              aria-pressed={o.id === offer.id}
              className={o.id === offer.id ? "selected" : ""}
              onClick={() => select(o.id)}
            >
              {localized(o.label, locale)}
            </button>
          ))}
        </div>
      )}
      <p>{localized(p.description, locale)}</p>
      {p.comparison && <CompareFrame title={title} pair={p.comparison} />}
      <div className="quick-actions">
        {owned ? (
          <Link
            className="button"
            to={`/library?offer=${encodeURIComponent(offer.id)}`}
            onClick={close}
          >
            {t("Mở Thư viện", "Open My Library")}
          </Link>
        ) : (
          p.status === "active" &&
          offer && (
            <button
              className="button"
              onClick={() => {
                close();
                addCart(p, offer);
              }}
            >
              <ShoppingBag size={16} />
              {t("Thêm vào giỏ hàng", "Add to cart")}
            </button>
          )
        )}
        <Link
          className="text-link"
          to={`/products/${p.slug}?option=${encodeURIComponent(offer?.id ?? "")}`}
          onClick={close}
        >
          {t("Xem chi tiết", "View details")}
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </div>
  );
}
