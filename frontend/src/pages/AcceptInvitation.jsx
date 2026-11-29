import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCompany } from "../hooks/useCompany";
import { useI18n } from "../i18n/I18nContext";

export default function AcceptInvitation() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { acceptInvitation } = useCompany(null);

  const [code, setCode] = useState(searchParams.get("code") || "");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);

  // Manejo directo si hay código por URL al cargar
  useEffect(() => {
    if (searchParams.get("code")) {
      handleAccept();
    }
    // eslint-disable-next-line
  }, []);

  async function handleAccept(e) {
    if (e) e.preventDefault();
    if (!code) {
      setError(t("invite.noCode"));
      return;
    }
    setSubmitting(true);
    setSuccess(null);
    setError(null);
    try {
      await acceptInvitation(code);
      setSuccess(t("invite.accepted"));
      setTimeout(() => {
        navigate("/main");
      }, 1500);
    } catch (err) {
      setError(err.message || t("invite.failed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container py-5">
      <div className="card shadow-card p-4 mx-auto" style={{maxWidth: 480}}>
        <h2 className="mb-3">{t("invite.title")}</h2>
        <form onSubmit={handleAccept}>
          <div className="mb-3">
            <label htmlFor="code" className="form-label">{t("invite.code")}</label>
            <input
              type="text"
              id="code"
              className="form-control"
              value={code}
              onChange={e => setCode(e.target.value)}
              disabled={submitting}
              required
            />
          </div>
          {error && <div className="alert alert-danger">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}
          <button className="btn btn-primary" type="submit" disabled={submitting || !code}>
            {submitting ? t("invite.processing") : t("invite.title")}
          </button>
        </form>
        <button
          className="btn btn-link mt-3"
          onClick={() => navigate("/main")}
          disabled={submitting}
        >
          {t("invite.backToDashboard")}
        </button>
      </div>
    </div>
  );
}
