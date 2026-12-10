import { useEffect, useRef, useState } from "react";
import {
  Aperture,
  Layers3,
  Image as ImageIcon,
  Pause,
  Play,
} from "lucide-react";
import type { ProductContent } from "@zenith/shared/browser";
import { useShop } from "../lib/context";
import { Artwork } from "../components/Artwork";
import { clamp, createStudioState } from "./state";
import type { mountStudio } from "./main";

export function LensStage({
  poster,
  title,
  art,
}: {
  poster: string;
  title: string;
  art?: ProductContent["coverArt"];
}) {
  const { t } = useShop();
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef(createStudioState()),
    engine = useRef<ReturnType<typeof mountStudio> | null>(null);
  const posterImage = useRef<HTMLImageElement>(null);
  const [active, setActive] = useState(0),
    [ready, setReady] = useState(false),
    [running, setRunning] = useState(true);
  const [failure, setFailure] = useState(false),
    [explicit, setExplicit] = useState(false);
  const saveData = !!(
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection?.saveData;
  const [quiet, setQuiet] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setQuiet(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    engine.current?.image(posterImage.current);
  }, [poster]);
  useEffect(() => {
    const el = canvas.current;
    if (!el || ((quiet || saveData) && !explicit)) return;
    let alive = true;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const stagePoster = posterImage.current;
      if (stagePoster) await stagePoster.decode().catch(() => {});
      if (!alive) return;
      void import("./main")
        .then(({ mountStudio }) => {
          if (!alive) return;
          const instance = mountStudio(el, model.current, () => {
            if (alive) {
              setReady(false);
              setFailure(true);
            }
          });
          engine.current = instance;
          instance.image(posterImage.current);
          instance.wake();
          setReady(true);
        })
        .catch(() => {
          if (alive) setFailure(true);
        });
    });
    observer.observe(el);
    return () => {
      alive = false;
      observer.disconnect();
      engine.current?.dispose();
      engine.current = null;
      setReady(false);
    };
  }, [quiet, explicit, saveData]);
  useEffect(() => {
    const track = host.current?.closest<HTMLElement>(".scene-track"),
      panel = track?.querySelector<HTMLElement>(".showcase");
    if (!track || !panel || quiet) return;
    let pending = 0;
    function measure() {
      pending = 0;
      const pinned = track!.offsetHeight - panel!.offsetHeight;
      const travel =
        pinned > 90 ? pinned : Math.min(panel!.offsetHeight * 0.48, 220);
      if (travel <= 0) return;
      const top = parseFloat(getComputedStyle(panel!).top) || 60;
      const phase =
        2 * clamp((top - track!.getBoundingClientRect().top) / travel);
      model.current.targetPhase = phase;
      setActive(Math.round(phase));
      engine.current?.wake();
    }
    function onScroll() {
      if (!pending) pending = requestAnimationFrame(measure);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      cancelAnimationFrame(pending);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [quiet]);
  function select(index: number) {
    const track = host.current?.closest<HTMLElement>(".scene-track"),
      panel = track?.querySelector<HTMLElement>(".showcase");
    if (
      track &&
      panel &&
      !quiet &&
      track.offsetHeight - panel.offsetHeight > 90
    ) {
      const top = parseFloat(getComputedStyle(panel).top) || 0;
      window.scrollTo({
        top:
          scrollY +
          track.getBoundingClientRect().top -
          top +
          ((track.offsetHeight - panel.offsetHeight) * index) / 2,
        behavior: "smooth",
      });
    }
    model.current.targetPhase = index;
    setActive(index);
    engine.current?.wake();
  }
  const stages = [
    [Aperture, t("Ống kính", "Lens")],
    [Layers3, t("Tách lớp", "Exploded view")],
    [ImageIcon, t("Khung hình", "Frame")],
  ] as const;
  return (
    <div
      ref={host}
      className="lens-stage"
      data-ready={ready}
      data-phase={active}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || quiet) return;
        const r = e.currentTarget.getBoundingClientRect();
        model.current.pointerX = (2 * (e.clientX - r.left)) / r.width - 1;
        model.current.pointerY = (2 * (e.clientY - r.top)) / r.height - 1;
      }}
      onPointerLeave={() => {
        model.current.pointerX = 0;
        model.current.pointerY = 0;
      }}
    >
      <Artwork
        ref={posterImage}
        key={poster}
        className="showcase-art"
        onLoad={(event) => engine.current?.image(event.currentTarget)}
        onError={() => engine.current?.image(null)}
        src={poster}
        art={art}
        sizes="(max-width:700px) 100vw, 65vw"
        fetchPriority="high"
        alt={title}
      />
      <canvas ref={canvas} aria-hidden="true" />
      <div
        className="lens-controls"
        role="group"
        aria-label={t("Góc xem ống kính", "Lens views")}
      >
        {ready
          ? stages.map(([Icon, label], i) => (
              <button
                key={i}
                type="button"
                aria-label={label}
                aria-pressed={i === active}
                onClick={() => select(i)}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))
          : !failure &&
            (quiet || saveData) && (
              <button type="button" onClick={() => setExplicit(true)}>
                <Aperture size={15} /> {t("Xem 3D", "View in 3D")}
              </button>
            )}
        {ready && (
          <button
            className="lens-pause"
            type="button"
            aria-label={
              running
                ? t("Tạm dừng chuyển động", "Pause motion")
                : t("Tiếp tục chuyển động", "Resume motion")
            }
            aria-pressed={!running}
            onClick={() => {
              model.current.running = !running;
              setRunning(!running);
              engine.current?.wake();
            }}
          >
            {running ? <Pause size={13} /> : <Play size={13} />}
          </button>
        )}
      </div>
    </div>
  );
}
