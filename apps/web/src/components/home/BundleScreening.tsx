import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clapperboard, Play, Plus } from "lucide-react";
import {
  localized,
  type CatalogCard,
  type Media,
  type PublicProduct,
} from "@zenith/shared/browser";
import { useShop } from "../../lib/context";
import { useResource } from "../../lib/useResource";
import { LazyImage, Preview } from "../Preview";
import { Artwork } from "../Artwork";
import { Modal } from "../Primitives";

export function BundleScreening({ bundle }: { bundle: CatalogCard }) {
  const { t, locale, money } = useShop();
  const section = useRef<HTMLElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [near, setNear] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const [selection, setSelection] = useState({
    current: bundle.id,
    previous: "",
  });
  const [watch, setWatch] = useState<Media | null>(null);

  useEffect(() => {
    const node = section.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "180px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const detail = useResource<{ product: PublicProduct }>(
    near ? `/products/${encodeURIComponent(bundle.slug)}?related=none` : null,
  );
  const bundleTitle = localized(bundle.title, locale);
  const href = `/products/${bundle.slug}`;
  const baseMedia =
    bundle.media.find((item) => item.type === "video") ?? bundle.media[0];
  const frames = [
    {
      id: bundle.id,
      title: bundleTitle,
      poster:
        bundle.cover ||
        baseMedia?.poster ||
        (baseMedia?.type === "image" ? baseMedia.url : ""),
      media: baseMedia,
    },
  ];
  const parts = detail.data?.product.offers[0]?.components ?? [];
  for (const [index, part] of parts.entries()) {
    if (!part.preview) continue;
    frames.push({
      id: `part-${index}`,
      title: localized(part.title, locale),
      poster:
        part.preview.type === "image"
          ? part.preview.url
          : part.preview.poster || "",
      media: part.preview,
    });
  }
  const active =
    frames.find((frame) => frame.id === selection.current) ?? frames[0];
  const position = frames.indexOf(active);
  const playLabel = t("Phát bản xem trước", "Play preview");
  const choose = (id: string) => {
    if (id !== active.id) setSelection({ current: id, previous: active.id });
  };
  return (
    <section
      ref={section}
      className="bundle-feature container"
      aria-labelledby="bundle-screening-heading"
      onFocusCapture={() => setNear(true)}
    >
      <div className="screening-player" data-home-reveal>
        <div
          className="screening-window"
          id="bundle-screening-window"
          onPointerDown={(event) => {
            if (
              !event.isPrimary ||
              event.pointerType === "mouse" ||
              (event.target instanceof Element &&
                event.target.closest("button"))
            )
              return;
            touchStart.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerCancel={() => {
            touchStart.current = null;
          }}
          onPointerUp={(event) => {
            const origin = touchStart.current;
            touchStart.current = null;
            if (!origin || !event.isPrimary) return;
            const dx = event.clientX - origin.x;
            if (
              Math.abs(dx) < 40 ||
              Math.abs(dx) <= Math.abs(event.clientY - origin.y) * 1.5
            )
              return;
            choose(
              frames[
                (position + (dx < 0 ? 1 : -1) + frames.length) % frames.length
              ].id,
            );
          }}
        >
          {frames
            .filter((f) => f.id === active.id || f.id === selection.previous)
            .map((frame) => (
              <div
                className="screening-image"
                key={frame.id}
                data-current={frame.id === active.id}
                aria-hidden="true"
              >
                {frame.poster ? (
                  <Artwork
                    src={near ? frame.poster : undefined}
                    art={frame.id === bundle.id ? bundle.coverArt : undefined}
                    sizes="(max-width: 760px) 92vw, 52vw"
                    decoding="async"
                    alt=""
                  />
                ) : (
                  <Clapperboard size={38} />
                )}
              </div>
            ))}
          <div className="screening-caption">
            <span className="screening-counter" aria-hidden="true">
              {String(position + 1).padStart(2, "0")} /{" "}
              {String(frames.length).padStart(2, "0")}
            </span>
            <strong aria-live="polite" aria-atomic="true">
              {active.title}
            </strong>
            {active.media?.type === "video" && (
              <button
                className="screening-play"
                type="button"
                aria-label={`${playLabel} · ${active.title}`}
                onClick={() => setWatch(active.media)}
              >
                <Play size={16} fill="currentColor" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {frames.length > 1 ? (
          <div
            className="screening-strip"
            role="group"
            aria-label={t("Chọn cảnh trong Bundle", "Select a bundle preview")}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                return;
              event.preventDefault();
              const offset = event.key === "ArrowLeft" ? -1 : 1;
              const next = (position + offset + frames.length) % frames.length;
              choose(frames[next].id);
              event.currentTarget.querySelectorAll("button")[next]?.focus();
            }}
          >
            {frames.map((frame, i) => (
              <button
                type="button"
                key={frame.id}
                aria-pressed={i === position}
                aria-controls="bundle-screening-window"
                aria-label={`${t("Xem cảnh", "Show preview")} · ${frame.title}`}
                onPointerUp={(event) => {
                  // Touch browsers can suppress the click immediately following a swipe.
                  if (
                    event.isPrimary &&
                    event.pointerType === "touch" &&
                    event.currentTarget.contains(
                      document.elementFromPoint(event.clientX, event.clientY),
                    )
                  )
                    choose(frame.id);
                }}
                onClick={() => choose(frame.id)}
                title={frame.title}
              >
                {frame.poster ? (
                  <LazyImage
                    src={frame.poster}
                    art={i === 0 ? bundle.coverArt : undefined}
                    sizes="100px"
                    alt=""
                  />
                ) : (
                  <Clapperboard size={18} />
                )}
                <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              </button>
            ))}
          </div>
        ) : detail.error ? (
          <button
            className="screening-retry"
            type="button"
            onClick={detail.reload}
          >
            {t("Tải lại danh sách cảnh", "Reload preview list")}
          </button>
        ) : bundle.offers[0]?.components.length && (!near || detail.loading) ? (
          <div className="screening-strip-reserve" aria-hidden="true" />
        ) : null}
      </div>
      <div className="bundle-copy" data-home-reveal>
        <span className="product-kind">{t("Bộ sưu tập", "Collection")}</span>
        <h2 id="bundle-screening-heading">{bundleTitle}</h2>
        <p>
          {t(
            "Một bộ sưu tập, nhiều chất liệu. Tải trọn bộ hoặc chọn từng file cho dự án của bạn.",
            "One collection. More possibilities. Download the complete pack or choose individual files for your project.",
          )}
        </p>
        <div className="bundle-contents-summary">
          {bundle.offers[0]?.components.slice(0, 3).map((item, i) => (
            <span key={i}>
              <Plus size={13} aria-hidden="true" />
              {localized(item.title, locale)}
            </span>
          ))}
        </div>
        <div className="bundle-feature-action">
          <Link className="button" to={href}>
            {t("Khám phá Bundle", "Explore the bundle")}
            <ArrowUpRight size={17} />
          </Link>
          {bundle.offers.length > 0 && (
            <strong>
              {money(Math.min(...bundle.offers.map((o) => o.priceVnd)))}
            </strong>
          )}
        </div>
        <p className="bundle-credit-note">
          {t(
            "Đã sở hữu video thành phần? Ưu đãi được tính theo chính sách của Bundle tại thanh toán.",
            "Already own a clip? Eligible ownership credits are applied at checkout.",
          )}
        </p>
      </div>
      <Modal open={!!watch} onClose={() => setWatch(null)} title={active.title}>
        {watch && (
          <Preview
            url={watch.url}
            poster={active.poster}
            label={active.title}
            playOnMount
          />
        )}
      </Modal>
    </section>
  );
}
