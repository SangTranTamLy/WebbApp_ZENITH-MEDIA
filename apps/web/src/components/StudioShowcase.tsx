import { useState } from "react";
import { Link } from "react-router-dom";
import { Aperture, ArrowRight, ArrowUpRight, Film, Play } from "lucide-react";
import {
  localized,
  type CatalogCard,
  type Media,
} from "@zenith/shared/browser";
import { useShop } from "../lib/context";
import { Artwork } from "./Artwork";
import { ErrorState, Loading, Modal } from "./Primitives";
import { Preview } from "./Preview";
import { LensStage } from "../studio/LensStage";
import "./StudioShowcase.css";

interface ShowcaseProps {
  frames: CatalogCard[];
  heroMediaId?: string | null;
  loading: boolean;
  error: string;
  retry: () => void;
}

export function StudioShowcase({
  frames,
  heroMediaId,
  loading,
  error,
  retry,
}: ShowcaseProps) {
  const { t, locale, settings } = useShop();
  const [selected, select] = useState("");
  const [watch, setWatch] = useState<Media | null>(null);
  const index = Math.max(
    0,
    frames.findIndex((p) => p.id === selected),
  );
  const product = frames[index];
  const media =
    (index === 0 && product?.media.find((m) => m.id === heroMediaId)) ||
    product?.media[0];
  const poster =
    media?.type === "image" ? media.url : media?.poster || product?.cover;
  const title = settings
    ? localized(settings.heroTitle, locale)
    : t("Từng khung hình.\nMột dấu ấn riêng.", "Every frame.\nMake it yours.");
  const [firstLine, ...otherLines] = title.split("\n");

  return (
    <div className="scene-track">
      <section className="showcase container" aria-labelledby="showcase-title">
        <div className="showcase-stage">
          <div className="showcase-copy">
            <span className="showcase-kicker">
              <Aperture size={16} aria-hidden="true" />
              {t("Thư viện chuyển động", "Motion library")}
            </span>
            <h1 id="showcase-title">
              {firstLine}
              {otherLines.length > 0 && <span>{otherLines.join("\n")}</span>}
            </h1>
            <p>
              {settings
                ? localized(settings.heroDescription, locale)
                : t(
                    "Video, overlay và tài nguyên After Effects cho ý tưởng tiếp theo của bạn.",
                    "Videos, overlays and After Effects assets for your next idea.",
                  )}
            </p>
            <Link className="button showcase-browse" to="/shop">
              {t("Khám phá tài nguyên", "Explore the collection")}
              <ArrowRight size={17} />
            </Link>
          </div>
          <div className="showcase-visual">
            {poster ? (
              <LensStage
                poster={poster}
                title={localized(product.title, locale)}
                art={product.coverArt}
              />
            ) : (
              <div className="showcase-fallback">
                {error ? (
                  <ErrorState message={error} retry={retry} />
                ) : loading ? (
                  <Loading />
                ) : (
                  <>
                    <Film size={32} />
                    <span>
                      {t(
                        "Bộ sưu tập đang được chuẩn bị.",
                        "The collection is taking shape.",
                      )}
                    </span>
                  </>
                )}
              </div>
            )}
            {media?.type === "video" && (
              <button
                className="showcase-play"
                type="button"
                aria-label={t("Xem preview nổi bật", "Watch featured preview")}
                onClick={() => setWatch(media)}
              >
                <Play size={15} fill="currentColor" aria-hidden="true" />
                {t("Xem thử", "Play preview")}
              </button>
            )}
          </div>
        </div>
        {(product || loading) && (
          <div className="showcase-strip">
            {product ? (
              <>
                <div
                  className="showcase-caption"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span className="showcase-format">
                    {product.tags[0] || product.kind}
                  </span>
                  <Link key={product.id} to={`/products/${product.slug}`}>
                    {localized(product.title, locale)}{" "}
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
                {frames.length > 1 && (
                  <div
                    className="showcase-picker"
                    role="group"
                    aria-label={t(
                      "Chọn tác phẩm xem trước",
                      "Choose a featured work",
                    )}
                  >
                    <span className="frame-index" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                      <span> / {String(frames.length).padStart(2, "0")}</span>
                    </span>
                    {frames.map((frame, i) => (
                      <button
                        key={frame.id}
                        type="button"
                        aria-pressed={i === index}
                        aria-label={`${t("Chọn", "Select")} ${localized(frame.title, locale)}`}
                        title={localized(frame.title, locale)}
                        onClick={() => select(frame.id)}
                      >
                        {frame.cover ? (
                          <Artwork
                            art={frame.coverArt}
                            src={frame.cover}
                            sizes="64px"
                            decoding="async"
                            alt=""
                          />
                        ) : (
                          <Film size={16} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <span className="caption-placeholder" aria-hidden="true" />
            )}
          </div>
        )}
        <Modal
          open={!!watch}
          onClose={() => setWatch(null)}
          title={
            product ? localized(product.title, locale) : t("Xem thử", "Preview")
          }
        >
          {watch && (
            <Preview
              url={watch.url}
              poster={watch.poster || product?.cover || ""}
              label={localized(watch.label, locale)}
              playOnMount
            />
          )}
        </Modal>
      </section>
    </div>
  );
}
