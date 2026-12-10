import { useEffect, useRef, useState } from "react";
import type { ProductContent } from "@zenith/shared/browser";
import { Artwork } from "./Artwork";

// Keep off-screen catalog art from competing with the selected hero image.
// Native loading="lazy" alone may fetch several screens of product covers.
export function LazyImage({
  src,
  alt,
  sizes,
  art,
}: {
  src: string;
  alt: string;
  sizes?: string;
  art?: ProductContent["coverArt"];
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNearby(true);
        observer.disconnect();
      },
      { rootMargin: "240px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <Artwork
      ref={ref}
      art={art}
      src={nearby ? src : undefined}
      sizes={sizes}
      alt={alt}
      decoding="async"
    />
  );
}

export function Preview({
  url,
  poster,
  auto = false,
  playOnMount = false,
  art,
  sizes,
  label,
}: {
  url?: string;
  poster: string;
  auto?: boolean;
  playOnMount?: boolean;
  sizes?: string;
  art?: ProductContent["coverArt"];
  label: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || !auto) return;
    video.removeAttribute("src");
    delete video.dataset.ready;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (
      navigator as Navigator & {
        connection?: EventTarget & { saveData?: boolean };
      }
    ).connection;
    let visible = false;
    const sync = () => {
      if (
        visible &&
        !reduced.matches &&
        !connection?.saveData &&
        !document.hidden
      ) {
        if (url && !video.getAttribute("src")) video.src = url;
        void video.play().catch(() => {});
      } else {
        video.pause();
        if (reduced.matches || connection?.saveData) {
          delete video.dataset.ready;
          if (video.hasAttribute("src")) {
            video.removeAttribute("src");
            video.load();
          }
        }
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.4;
        sync();
      },
      { threshold: 0.4 },
    );
    observer.observe(video);
    const onVisibility = sync;
    const onMotion = sync;
    document.addEventListener("visibilitychange", onVisibility);
    reduced.addEventListener("change", onMotion);
    connection?.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      video.pause();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onMotion);
      connection?.removeEventListener("change", sync);
    };
  }, [auto, url]);
  if (url && auto)
    return (
      <span className="preview-media">
        {poster && (
          <LazyImage art={art} src={poster} alt={label} sizes={sizes} />
        )}
        <video
          ref={ref}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          onPlaying={(e) => {
            e.currentTarget.dataset.ready = "true";
          }}
        />
      </span>
    );
  return url ? (
    <video
      ref={ref}
      src={url}
      poster={poster}
      muted={auto}
      loop={auto}
      playsInline
      preload={poster ? "none" : "metadata"}
      controls={!auto}
      autoPlay={playOnMount}
      aria-label={label}
    />
  ) : poster ? (
    <LazyImage art={art} src={poster} alt={label} sizes={sizes} />
  ) : (
    <div className="media-placeholder" aria-label={label} />
  );
}
