// frontend/src/pages/CreateCompany.jsx
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

export default function CreateCompany() {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    legal_name: "",
    trade_name: "",
    description: "",
    entity_type: "",
    incorporation_date: "",
    country: "",
    currency: "USD",
    address: "",
    legal_representive: "",
    legal_representive_text: "",
    legal_representive_phone: "",
    is_multinational: false,
  });

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    // Validation
    if (!form.name || !form.legal_name || !form.entity_type) {
      setError(t("panel.CreateCompany.nameLegalNameAndEntity"));
      setSubmitting(false);
      return;
    }

    try {
      const company = await api.post("/companies", form);
      toast.success(t("panel.CreateCompany.companyCreatedSuccessfully"));
      navigate(`/main/${encodeURIComponent(user.email)}/company/${company.id}`);
    } catch (err) {
      setError(err.message || t("panel.CreateCompany.failedToCreateCompany"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4">
      <div className="card shadow-card rounded-xl2">
        <div className="card-body">
          <h2 className="text-h2 mb-4">{t("panel.CreateCompany.createCompany")}</h2>
          <p className="text-muted mb-4">
            {t("panel.CreateCompany.registerYourTourismCompanyTo")}
          </p>

          {error && <div className="alert alert-danger">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              {/* Basic Information */}
              <div className="col-12">
                <h5 className="fw-semibold">{t("panel.CreateCompany.basicInformation")}</h5>
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.companyName")}</label>
                <input
                  className="form-control"
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.legalName")}</label>
                <input
                  className="form-control"
                  value={form.legal_name}
                  onChange={(e) => setField("legal_name", e.target.value)}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.tradeName")}</label>
                <input
                  className="form-control"
                  value={form.trade_name}
                  onChange={(e) => setField("trade_name", e.target.value)}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.entityType")}</label>
                <select
                  className="form-select"
                  value={form.entity_type}
                  onChange={(e) => setField("entity_type", e.target.value)}
                  required
                >
                  <option value="">{t("panel.CreateCompany.select")}</option>
                  <option value="sole_proprietorship">{t("panel.CreateCompany.soleProprietorship")}</option>
                  <option value="llc">{t("panel.CreateCompany.llc")}</option>
                  <option value="corporation">{t("panel.CreateCompany.corporation")}</option>
                  <option value="partnership">{t("panel.CreateCompany.partnership")}</option>
                  <option value="other">{t("panel.CreateCompany.other")}</option>
                </select>
              </div>

              <div className="col-12">
                <label className="form-label">{t("panel.CreateCompany.description")}</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setField("description", e.target.value)}
                  placeholder={t("panel.CreateCompany.describeYourCompanyAndServices")}
                />
              </div>

              {/* Legal Information */}
              <div className="col-12 mt-4">
                <h5 className="fw-semibold">{t("panel.CreateCompany.legalInformation")}</h5>
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.incorporationDate")}</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.incorporation_date}
                  onChange={(e) => setField("incorporation_date", e.target.value)}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.country")}</label>
                <input
                  className="form-control"
                  value={form.country}
                  onChange={(e) => setField("country", e.target.value)}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.currency")}</label>
                <select
                  className="form-select"
                  value={form.currency}
                  onChange={(e) => setField("currency", e.target.value)}
                >
                  <option value="USD">{t("panel.CreateCompany.usd")}</option>
                  <option value="EUR">{t("panel.CreateCompany.eur")}</option>
                  <option value="GBP">{t("panel.CreateCompany.gbp")}</option>
                  <option value="CLP">{t("panel.CreateCompany.clp")}</option>
                  <option value="ARS">{t("panel.CreateCompany.ars")}</option>
                  <option value="BRL">{t("panel.CreateCompany.brl")}</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">{t("panel.CreateCompany.address")}</label>
                <input
                  className="form-control"
                  value={form.address}
                  onChange={(e) => setField("address", e.target.value)}
                  required
                />
              </div>

              {/* Legal Representative */}
              <div className="col-12 mt-4">
                <h5 className="fw-semibold">{t("panel.CreateCompany.legalRepresentative")}</h5>
              </div>

              <div className="col-md-4">
                <label className="form-label">{t("panel.CreateCompany.name")}</label>
                <input
                  className="form-control"
                  value={form.legal_representive}
                  onChange={(e) => setField("legal_representive", e.target.value)}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">{t("panel.CreateCompany.idTaxNumber")}</label>
                <input
                  className="form-control"
                  value={form.legal_representive_text}
                  onChange={(e) => setField("legal_representive_text", e.target.value)}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">{t("panel.CreateCompany.phone")}</label>
                <input
                  className="form-control"
                  value={form.legal_representive_phone}
                  onChange={(e) => setField("legal_representive_phone", e.target.value)}
                  required
                />
              </div>

              <div className="col-12">
                <div className="form-check">
                  <input
                    id="multinational"
                    type="checkbox"
                    className="form-check-input"
                    checked={form.is_multinational}
                    onChange={(e) => setField("is_multinational", e.target.checked)}
                  />
                  <label htmlFor="multinational" className="form-check-label">
                    {t("panel.CreateCompany.multinationalCompany")}
                  </label>
                </div>
              </div>
            </div>

            <div className="d-flex gap-2 mt-4">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => navigate(-1)}
                disabled={submitting}
              >
                {t("panel.CreateCompany.cancel")}
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? t("panel.CreateCompany.creating") : t("panel.CreateCompany.createCompany")}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}