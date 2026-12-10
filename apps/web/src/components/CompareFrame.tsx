import { useId } from "react";
import { ChevronsLeftRight } from "lucide-react";
import { useShop } from "../lib/context";
export function CompareFrame({
  pair,
  title,
}: {
  pair: { before: string; after: string };
  title: string;
}) {
  const { t } = useShop();
  const id = useId();
  if (!pair.before || !pair.after) return null;
  return (
    <section className="compare-section" aria-labelledby={id}>
      <h2 id={id}>{t("Trước và sau hiệu ứng", "Before and after")}</h2>
      <div className="compare-stage">
        <img
          src={pair.before}
          alt={t("Trước hiệu ứng", "Original") + " · " + title}
          loading="lazy"
        />
        <img
          className="compare-after"
          src={pair.after}
          alt={t("Sau hiệu ứng", "With effect") + " · " + title}
          loading="lazy"
        />
        <span className="compare-before-label">{t("Gốc", "Original")}</span>
        <span className="compare-after-label">
          {t("Có hiệu ứng", "With effect")}
        </span>
        <span className="compare-divider" aria-hidden="true">
          <ChevronsLeftRight size={20} />
        </span>
        <input
          type="range"
          min={0}
          max={100}
          defaultValue={50}
          aria-label={t(
            "So sánh ảnh gốc và ảnh có hiệu ứng",
            "Compare original and treated image",
          )}
          onInput={(e) =>
            e.currentTarget.parentElement?.style.setProperty(
              "--split",
              e.currentTarget.value + "%",
            )
          }
        />
      </div>
    </section>
  );
}
