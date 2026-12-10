import { useState } from "react";
import type { ProductContent } from "@zenith/shared/browser";
import type { AdminData } from "./types";
import { useShop } from "../lib/context";
import { errorMessage, post } from "../lib/api";
import { Artwork } from "../components/Artwork";
export function CoverEditor({
  draft,
  data,
  onChange,
  reload,
}: {
  draft: ProductContent;
  data: AdminData;
  onChange: (patch: Partial<ProductContent>) => void;
  reload: () => void;
}) {
  const { t, locale, toast } = useShop();
  const [file, setFile] = useState(""),
    [start, setStart] = useState(0),
    [busy, setBusy] = useState(false);
  async function generate() {
    setBusy(true);
    try {
      await post("/admin/jobs", { fileId: file, type: "artwork", start });
      reload();
      toast(t("Đã xếp hàng tạo ảnh bìa.", "Cover queued."));
    } catch (e) {
      toast(errorMessage(e, locale));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="form-panel">
      <summary>
        {t(
          "Ảnh bìa và so sánh hiệu ứng",
          "Cover artwork and effect comparison",
        )}
      </summary>
      <label>
        {t("Nguồn tạo bìa", "Cover source")}
        <select value={file} onChange={(e) => setFile(e.target.value)}>
          <option value="">{t("Chọn file", "Choose file")}</option>
          {data.files
            .filter(
              (f) =>
                f.status === "ready" &&
                f.purpose !== "attachment" &&
                /^(image|video)\//.test(f.type),
            )
            .map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        {t("Mốc lấy khung hình (giây)", "Poster time (seconds)")}
        <input
          type="number"
          min={0}
          max={86400}
          value={start}
          onChange={(e) => setStart(Math.max(0, Number(e.target.value)))}
        />
      </label>
      <button
        className="button secondary"
        type="button"
        disabled={busy || !file}
        onClick={() => void generate()}
      >
        {t("Tạo các kích thước WebP", "Generate WebP sizes")}
      </button>
      <label>
        {t("Bìa đã tạo", "Generated cover")}
        <select
          value={
            data.jobs.find((j) => j.artwork?.src === draft.cover)?.id ?? ""
          }
          onChange={(e) => {
            const art = data.jobs.find((j) => j.id === e.target.value)?.artwork;
            if (art) onChange({ cover: art.src, coverArt: art });
          }}
        >
          <option value="">
            {t("Chọn ảnh đã xử lý", "Choose a processed image")}
          </option>
          {data.jobs
            .filter((j) => j.status === "done" && j.artwork)
            .map((j) => (
              <option key={j.id} value={j.id}>
                {data.files.find((f) => f.id === j.fileId)?.name} · {j.start}s
              </option>
            ))}
        </select>
      </label>
      {draft.coverArt && (
        <>
          <Artwork
            src={draft.cover}
            art={draft.coverArt}
            sizes="280px"
            alt={t("Xem trước bìa", "Cover preview")}
            style={{
              width: "100%",
              maxWidth: 280,
              aspectRatio: "16/9",
              objectFit: "cover",
            }}
          />
          {(["focalX", "focalY"] as const).map((key, i) => (
            <label key={key}>
              {i
                ? t("Tâm dọc", "Vertical focus")
                : t("Tâm ngang", "Horizontal focus")}
              <input
                type="range"
                min={0}
                max={100}
                value={draft.coverArt?.[key] ?? 50}
                onChange={(e) =>
                  onChange({
                    coverArt: {
                      ...draft.coverArt!,
                      [key]: Number(e.target.value),
                    },
                  })
                }
              />
            </label>
          ))}
        </>
      )}
      {(["before", "after"] as const).map((key, i) => (
        <label key={key}>
          {i
            ? t("URL ảnh sau hiệu ứng", "After image URL")
            : t("URL ảnh gốc", "Before image URL")}
          <input
            value={draft.comparison?.[key] ?? ""}
            onChange={(e) => {
              const pair = {
                before: "",
                after: "",
                ...draft.comparison,
                [key]: e.target.value,
              };
              onChange({
                comparison: pair.before || pair.after ? pair : undefined,
              });
            }}
          />
        </label>
      ))}
    </details>
  );
}
