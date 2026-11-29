// frontend/src/components/CancellationRateBadge.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

export function tierForRate(rate) {
  if (rate <= 0.05) return { label: "Reliable", badgeClass: "bg-success-subtle text-success-emphasis", textClass: "text-success" };
  if (rate <= 0.15) return { label: "Some cancellations", badgeClass: "bg-warning-subtle text-warning-emphasis", textClass: "text-warning" };
  return { label: "Frequent cancellations", badgeClass: "bg-danger-subtle text-danger-emphasis", textClass: "text-danger" };
}

export default function CancellationRateBadge({ companyId, className = "" }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!companyId) return;
    let alive = true;
    api
      .get(`/companies/${companyId}/cancellation-rate`, { skipAuth: true })
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null));
    return () => {
      alive = false;
    };
  }, [companyId]);

  if (!companyId || !data) return null;

  return (
    <Link
      to={`/companies/${companyId}`}
      className="text-decoration-none"
      onClick={(e) => e.stopPropagation()}
    >
      {data.sufficient_data ? (
        <span
          className={`badge ${tierForRate(data.cancellation_rate).badgeClass} ${className}`}
          title={t("reliability.rateTitle", { c: data.vendor_cancellations, b: data.total_bookings, d: data.window_days })}
        >
          {t("reliability.rateBadge", { pct: Math.round(data.cancellation_rate * 100) })}
        </span>
      ) : (
        <span
          className={`badge bg-secondary-subtle text-secondary-emphasis ${className}`}
          title={t("reliability.newVendorTitle")}
        >
          {t("reliability.newVendor")}
        </span>
      )}
    </Link>
  );
}
