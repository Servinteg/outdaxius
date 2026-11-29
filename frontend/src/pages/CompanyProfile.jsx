// frontend/src/pages/CompanyProfile.jsx
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../lib/api";
import { tierForRate } from "../components/CancellationRateBadge";
import { useI18n } from "../i18n/I18nContext";

export default function CompanyProfile() {
  const { t } = useI18n();
  const { companyId } = useParams();
  const [company, setCompany] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    api
      .get(`/companies/${companyId}/public`, { skipAuth: true })
      .then((d) => alive && setCompany(d))
      .catch((e) => alive && setError(e.message || t("reliability.companyNotFound")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [companyId]);

  if (loading) {
    return (
      <div className="container py-4">
        <p className="text-muted">{t("common.loading")}</p>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="container py-4">
        <div className="alert alert-danger">{error || t("reliability.companyNotFound")}</div>
      </div>
    );
  }

  const { cancellation } = company;

  return (
    <div className="container py-4" style={{ maxWidth: 720 }}>
      <h2 className="text-h1 mb-1">{company.name}</h2>
      {company.trade_name && company.trade_name !== company.name && (
        <p className="text-muted mb-2">{company.trade_name}</p>
      )}
      {company.country && <p className="small text-muted mb-3">{t("reliability.basedIn", { country: company.country })}</p>}
      {company.description && <p className="mb-4">{company.description}</p>}

      <div className="card shadow-card">
        <div className="card-body">
          <h5 className="card-title">{t("reliability.title")}</h5>
          {cancellation.sufficient_data ? (
            <>
              <p className={`fs-4 fw-bold mb-1 ${tierForRate(cancellation.cancellation_rate).textClass}`}>
                {t("reliability.rate", { pct: Math.round(cancellation.cancellation_rate * 100) })}
              </p>
              <p className="text-muted small mb-0">
                {t("reliability.detail", { c: cancellation.vendor_cancellations, b: cancellation.total_bookings, d: cancellation.window_days })}
              </p>
            </>
          ) : (
            <p className="text-muted mb-0">
              {t("reliability.notEnough", { b: cancellation.total_bookings })}
            </p>
          )}
        </div>
      </div>

      <Link to="/activities" className="btn btn-outline-secondary mt-3">
        {t("reliability.browseActivities")}
      </Link>
    </div>
  );
}
