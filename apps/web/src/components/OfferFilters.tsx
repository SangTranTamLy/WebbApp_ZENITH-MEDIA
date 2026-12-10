import { useEffect, useState, useSyncExternalStore } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { useShop } from "../lib/context";
import { useResource } from "../lib/useResource";
import { ErrorState, Modal } from "./Primitives";

type Props = {
  params: URLSearchParams;
  apply: (next: URLSearchParams) => void;
};
const keys = ["quality", "min", "max", "ae"] as const;
const mobile = () => matchMedia("(max-width: 767px)").matches;
function watchMobile(notify: () => void) {
  const media = matchMedia("(max-width: 767px)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
function useFilterLabels() {
  const { t } = useShop();
  return {
    quality: t("Chất lượng", "Quality"),
    min: t("Giá từ (VND)", "Min price (VND)"),
    max: t("Giá đến (VND)", "Max price (VND)"),
    ae: t("Phiên bản AE", "AE version"),
  };
}
function FilterFields({ params, apply, phone }: { phone: boolean } & Props) {
  const { t } = useShop(),
    labels = useFilterLabels();
  const [draft, setDraft] = useState(() => new URLSearchParams(params));
  const query = draft.toString(),
    min = draft.get("min"),
    max = draft.get("max");
  const invalid = !!min && !!max && Number(min) > Number(max);
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    if (query === debounced) return;
    const timer = setTimeout(() => setDebounced(query), 200);
    return () => clearTimeout(timer);
  }, [query, debounced]);
  const facets = useResource<{ qualities: string[]; versions: string[] }>(
    "/catalog/facets",
  );
  const count = useResource<{ total: number }>(
    phone && !invalid ? "/catalog?view=count&" + debounced : null,
  );
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(draft);
    if (value) next.set(key, value);
    else next.delete(key);
    setDraft(next);
  };
  return (
    <form
      className="filter-fields"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) apply(draft);
      }}
    >
      {facets.error && (
        <ErrorState message={facets.error} retry={facets.reload} />
      )}
      {keys.map((key) => (
        <label key={key}>
          {labels[key]}
          {key === "ae" || key === "quality" ? (
            <select
              name={key}
              aria-label={labels[key]}
              value={draft.get(key) ?? ""}
              onChange={(e) => update(key, e.target.value)}
            >
              <option value="">{t("Tất cả", "All")}</option>
              {[
                ...new Set([
                  ...(key === "quality"
                    ? (facets.data?.qualities ?? [])
                    : (facets.data?.versions ?? [])),
                  ...(draft.get(key) ? [draft.get(key)!] : []),
                ]),
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          ) : (
            <input
              type="number"
              min={0}
              max={1000000000}
              inputMode="numeric"
              name={key}
              aria-label={labels[key]}
              value={draft.get(key) ?? ""}
              onChange={(e) => update(key, e.target.value)}
            />
          )}
        </label>
      ))}
      {invalid && (
        <p role="alert">
          {t(
            "Giá đến phải lớn hơn hoặc bằng giá từ.",
            "The maximum price must cover the minimum price.",
          )}
        </p>
      )}
      {phone && (
        <p role="status" className="filter-count">
          {!invalid &&
            (count.loading || query !== debounced
              ? t("Đang đếm sản phẩm…", "Counting assets…")
              : count.data
                ? `${count.data.total} ${t("tài nguyên phù hợp", "matching assets")}`
                : "")}
        </p>
      )}
      {count.error && <ErrorState message={count.error} retry={count.reload} />}
      <button className="button" type="submit" disabled={invalid}>
        {t("Áp dụng", "Apply filters")}
      </button>
    </form>
  );
}
export function OfferFilters({ params, apply }: Props) {
  const { t } = useShop(),
    labels = useFilterLabels();
  const [open, setOpen] = useState(false);
  const phone = useSyncExternalStore(watchMobile, mobile, () => false);
  const title = t("Giá & thông số", "Price & specs");
  const fields = open ? (
    <FilterFields
      key={params.toString()}
      params={params}
      phone={phone}
      apply={(next) => {
        apply(next);
        setOpen(false);
      }}
    />
  ) : null;
  return (
    <div className="offer-filter">
      <button
        className="filter-switch"
        type="button"
        aria-expanded={open}
        aria-haspopup={phone ? "dialog" : undefined}
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={16} />
        {title}
      </button>
      {phone && open ? (
        <Modal open title={title} onClose={() => setOpen(false)}>
          {fields}
        </Modal>
      ) : (
        fields
      )}
      <div className="filter-chips">
        {keys
          .filter((key) => params.has(key))
          .map((key) => (
            <button
              key={key}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete(key);
                apply(next);
              }}
            >
              {labels[key]} · {params.get(key)} <X size={12} />
            </button>
          ))}
      </div>
    </div>
  );
}
