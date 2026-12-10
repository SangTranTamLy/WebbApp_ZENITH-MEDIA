import { Link, useSearchParams } from "react-router-dom";
import { useShop } from "../lib/context";
import { Status } from "../components/Primitives";
import type { AdminData } from "./types";

export function Overview({ data }: { data: AdminData }) {
  const { t, money, locale } = useShop();
  const [params, setParams] = useSearchParams();
  const m = data.metrics;
  if (!m) return null;
  const when = (value: string) => new Date(value).toLocaleString(locale);
  const digits = (value: number) => value.toLocaleString(locale);
  const rate = (n: number, d: number) =>
    d
      ? `${digits(n)} / ${digits(d)} (${(n / d).toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 })})`
      : "—";
  const summaries = [
    [t("Doanh thu đã xác nhận", "Confirmed revenue"), money(m.revenue)],
    [t("Chờ xác nhận", "Awaiting confirmation"), m.reported],
    [t("Sản phẩm đang bán", "Published products"), m.active],
    [t("Ticket đang mở", "Open tickets"), m.open],
  ] as const;
  const filters = [
    {
      key: "device",
      label: t("Thiết bị", "Device"),
      values: [
        ["mobile", t("Di động", "Mobile")],
        ["desktop", t("Máy tính", "Desktop")],
      ],
    },
    {
      key: "kind",
      label: t("Loại sản phẩm", "Asset type"),
      values: [
        ["video", "Video"],
        ["ae", "After Effects"],
        ["bundle", "Bundle"],
        ["mixed", t("Nhiều loại", "Mixed")],
      ],
    },
    {
      key: "source",
      label: t("Nguồn truy cập", "Source"),
      values: [
        ["direct", t("Trực tiếp", "Direct")],
        ["internal", t("Trong shop", "Store")],
        ["external", t("Trang khác", "Referral")],
      ],
    },
  ];
  return (
    <>
      <div className="metric-grid">
        {summaries.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="admin-overview-columns">
        <section className="form-panel">
          <h2>{t("Cần xử lý", "Needs attention")}</h2>
          {data.orders.map((o) => (
            <Link
              className="category-row"
              key={o.id}
              to={`/admin/orders/${o.id}`}
            >
              <span>
                {o.id}
                <small>{when(o.reportedAt ?? o.createdAt)}</small>
              </span>
              <Status value={o.status} />
            </Link>
          ))}
          {data.tickets.map((s) => (
            <Link className="category-row" key={s.id} to={`/support/${s.id}`}>
              <span>
                {s.subject}
                <small>{when(s.createdAt)}</small>
              </span>
              <Status value={s.status} />
            </Link>
          ))}
          {!data.orders.length && !data.tickets.length && (
            <p className="muted">
              {t(
                "Đã xử lý hết đơn cần đối chiếu và ticket đang mở.",
                "All payment reviews and open tickets are clear.",
              )}
            </p>
          )}
        </section>
        <section className="form-panel">
          <h2>{t("Tình trạng vận hành", "Operations")}</h2>
          <Link className="category-row" to="/admin/uploads">
            <span>{t("Tác vụ chờ xử lý", "Queued media jobs")}</span>
            <strong>{m.queued}</strong>
          </Link>
          <Link className="category-row" to="/admin/uploads">
            <span>{t("File cần khôi phục", "Files to restore")}</span>
            <strong>{m.missing}</strong>
          </Link>
          <Link className="category-row" to="/admin/notifications">
            <span>{t("Thông báo gửi lỗi", "Failed deliveries")}</span>
            <strong>{m.failed}</strong>
          </Link>
          {data.jobs.map((j) => (
            <Link
              className="category-row"
              key={j.id}
              to={`/admin/uploads#job-${j.id}`}
            >
              <span>
                {j.type}
                <small>
                  {when(j.createdAt)} · {t("Lần thử", "Attempts")} {j.attempts}
                </small>
              </span>
              <Status value={j.status} />
            </Link>
          ))}
          {data.outbox.map((o) => (
            <Link
              className="category-row"
              key={o.id}
              to={`/admin/notifications?item=${o.id}`}
            >
              <span>
                {o.title}
                <small>
                  {o.channel} · {t("Lần thử", "Attempts")} {o.attempts}
                </small>
              </span>
              <Status value={o.status} />
            </Link>
          ))}
        </section>
        <section className="form-panel">
          <h2>
            {t("Hành vi mua sắm · 30 ngày", "Shopping activity · 30 days")}
          </h2>
          <div className="activity-filters">
            {filters.map((f) => (
              <label key={f.key}>
                {f.label}
                <select
                  value={params.get(f.key) ?? ""}
                  onChange={(e) => {
                    const next = new URLSearchParams(params);
                    if (e.target.value) next.set(f.key, e.target.value);
                    else next.delete(f.key);
                    setParams(next);
                  }}
                >
                  <option value="">{t("Tất cả", "All")}</option>
                  {f.values.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <dl className="spec-list">
            {[
              [t("Lượt xem sản phẩm", "Product views"), m.activity.view ?? 0],
              [
                t("Lượt đổi phiên bản", "Option changes"),
                m.activity.option ?? 0,
              ],
              [
                t("Lượt vào thanh toán", "Checkout visits"),
                m.activity.checkout ?? 0,
              ],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="form-panel">
          <h2>{t("Đơn tạo trong 30 ngày", "Orders created in 30 days")}</h2>
          <dl className="spec-list">
            {[
              [
                t("Đã trả / đơn có phí", "Paid / chargeable orders"),
                rate(m.paid, m.created),
              ],
              [
                t("Đã cấp link tải / đã trả", "Download link issued / paid"),
                rate(m.downloaded, m.paid),
              ],
              [t("Đơn miễn phí đã hoàn tất", "Completed free orders"), m.free],
              [
                t("Chờ đối soát · trung vị", "Median review time"),
                m.reviewMinutes > 0
                  ? m.reviewMinutes.toLocaleString(locale, {
                      maximumFractionDigits: 1,
                    }) + " min"
                  : "—",
              ],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
